"""One model pair per process. Inputs and crops are never written to disk."""
from functools import lru_cache
from io import BytesIO
import logging
import os
from pathlib import Path
from threading import Lock

import numpy as np
from PIL import Image, ImageOps
from pillow_heif import register_heif_opener

Image.MAX_IMAGE_PIXELS = 55_000_000
register_heif_opener()
UPLOAD_FORMATS = ['JPEG', 'PNG', 'WEBP', 'HEIF', 'AVIF', 'TIFF', 'BMP', 'GIF', 'JPEG2000']
lock = Lock()
log = logging.getLogger(__name__)
REFERENCE_MAX_SIDE = 1600
REFERENCE_MIN_FACE = 85


class ReferenceFaceError(ValueError):
    """The image opened, but the detector could not isolate a usable face."""


def decode(raw, *, upload=False):
    formats = UPLOAD_FORMATS if upload else ['JPEG', 'PNG', 'WEBP']
    with Image.open(BytesIO(raw), formats=formats) as im:
        if im.width * im.height > Image.MAX_IMAGE_PIXELS or (getattr(im, 'is_animated', False) and im.format != 'MPO'):
            raise ValueError('Use a still photo up to 55 megapixels.')
        return ImageOps.exif_transpose(im).convert('RGB')


def jpeg(image, width=None):
    if width:
        image = image.copy()
        image.thumbnail((width, width))
    buf = BytesIO()
    image.save(buf, 'JPEG', quality=93)
    return buf.getvalue()


def check_lighting(image):
    sample = image.copy()
    sample.thumbnail((256, 256))
    arr = np.asarray(sample, dtype=np.float32)
    h, w = arr.shape[:2]
    # Measure the center 70% where the cropped face sits to avoid background skew.
    y0, y1 = int(h * 0.15), max(int(h * 0.85), int(h * 0.15) + 1)
    x0, x1 = int(w * 0.15), max(int(w * 0.85), int(w * 0.15) + 1)
    center = arr[y0:y1, x0:x1]
    luma = 0.2126 * center[:, :, 0] + 0.7152 * center[:, :, 1] + 0.0722 * center[:, :, 2]
    mean = float(luma.mean())
    std = float(luma.std())
    clipped_high = float((luma >= 248).mean())
    if mean < 65:
        raise ReferenceFaceError('This photo is too dark. Choose a photo with brighter lighting on your face.')
    if mean > 215 or clipped_high > 0.35:
        raise ReferenceFaceError('This photo is too bright or washed out. Avoid harsh glare or direct flash.')
    if std < 24:
        raise ReferenceFaceError('The lighting looks too flat or hazy. Choose a clearer, well-lit photo.')


@lru_cache
def models():
    import cv2
    root = Path(os.getenv('MODELS', 'models'))
    cv2.setNumThreads(2)
    detector = cv2.FaceDetectorYN.create(str(root / 'yunet.onnx'), '', (320, 320), 0.8)
    recognizer = cv2.FaceRecognizerSF.create(str(root / 'sface.onnx'), '')
    return detector, recognizer


@lru_cache
def cuda_recognizer():
    if os.getenv('FACE_ACCELERATOR') != 'cuda':
        return None
    try:
        from cuda_faces import CudaSFace

        root = Path(os.getenv('MODELS', 'models'))
        recognizer = CudaSFace(root / 'sface.onnx')
        recognizer.feature(np.zeros((112,112,3), dtype=np.uint8))
        log.info('SFace embeddings are using CUDA.')
        return recognizer
    except Exception:
        log.exception('CUDA failed to initialize. SFace embeddings will use the CPU.')
        return None


def face_vector(recognizer, aligned):
    accelerator = cuda_recognizer()
    if accelerator is not None:
        try:
            result = accelerator.feature(aligned)
        except Exception:
            log.exception('CUDA inference failed. Falling back to the CPU for this face.')
            result = recognizer.feature(aligned)
    else:
        result = recognizer.feature(aligned)
    vector = result.reshape(128).copy()
    return vector / max(np.linalg.norm(vector), 1e-9)


def features(image, selfie=False, augment=False):
    image = image.copy()
    max_side = REFERENCE_MAX_SIDE if selfie else 2048
    image.thumbnail((max_side, max_side))
    frame = np.ascontiguousarray(np.asarray(image)[:, :, ::-1])
    vectors = []
    views = []
    with lock:
        detector, recognizer = models()
        import cv2
        # Preserve the original pass. Large foreground faces can exceed YuNet's
        # useful scale, so also detect on smaller views and map landmarks back.
        longest = max(image.size)
        sizes = [longest] + [n for n in (960, 480) if n < longest * 0.85]
        for size in sizes:
            ratio = size / longest
            dims = tuple(max(1, round(d * ratio)) for d in image.size)
            view = frame if size == longest else cv2.resize(frame, dims, interpolation=cv2.INTER_AREA)
            detector.setInputSize(dims)
            _, faces = detector.detect(view)
            if faces is None:
                continue
            if selfie and len(faces) != 1:
                raise ReferenceFaceError('We found more than one face. Crop the photo around your face.')
            for face in faces:
                face[:14:2] *= image.width / dims[0]
                face[1:14:2] *= image.height / dims[1]
                if selfie and face[2] < REFERENCE_MIN_FACE:
                    raise ReferenceFaceError('Your face takes up too little of the photo. Crop around your face or use a closer shot.')
                aligned = recognizer.alignCrop(frame, face)
                vec = face_vector(recognizer, aligned)
                if selfie:
                    if not vectors:
                        vectors.append(vec)
                    elif vectors[0] @ vec < 0.4:
                        raise ReferenceFaceError('We couldn’t isolate one face. Crop the photo around your face.')
                    if augment:
                        # Include reflected crops in the pooled representation to
                        # accommodate front cameras that mirror saved images.
                        reflected = face_vector(recognizer, cv2.flip(aligned, 1))
                        views.extend([vec, reflected])
                elif not any(existing @ vec > 0.85 for existing in vectors):
                    vectors.append(vec)
    if views:
        vectors.append(mean_reference(views))
    return vectors


def mean_reference(queries):
    center = np.mean(queries, axis=0)
    return center / max(np.linalg.norm(center), 1e-9)
