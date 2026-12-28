"""Independent face alignment and ResNet descriptors. Distances are Euclidean."""
from functools import lru_cache
import os
from pathlib import Path
from threading import Lock

import cv2
import dlib
import numpy as np

from vision import REFERENCE_MAX_SIDE, REFERENCE_MIN_FACE

_lock = Lock()


@lru_cache
def models():
    root = Path(os.getenv('MODELS','models'))
    return (
        dlib.get_frontal_face_detector(),
        cv2.FaceDetectorYN.create(str(root / 'yunet.onnx'), '', (320, 320), .72),
        dlib.shape_predictor(str(root / 'shape_predictor_5_face_landmarks.dat')),
        dlib.face_recognition_model_v1(str(root / 'dlib_face_recognition_resnet_model_v1.dat')),
    )


def square_region(box):
    x, y, w, h = box
    side = (w + h) / 2
    left, top = round(x + (w - side) / 2), round(y + (h - side) / 2)
    size = round(side)
    return dlib.rectangle(left, top, left + size - 1, top + size - 1)


def boxes(rgb, hog, yunet):
    """Combine independent detector proposals in original image coordinates."""
    height, width = rgb.shape[:2]
    scale = min(1, 960 / max(width, height))
    small = cv2.resize(rgb, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    proposals = []
    for rect in hog(small, 0):
        proposals.append([round(n / scale) for n in
                          (rect.left(), rect.top(), rect.width(), rect.height())])
    for size in sorted({min(max(width, height), n) for n in (1600, 640)}, reverse=True):
        scale = size / max(width, height)
        view = cv2.resize(rgb, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        yunet.setInputSize(view.shape[1::-1])
        _, faces = yunet.detect(cv2.cvtColor(view, cv2.COLOR_RGB2BGR))
        if faces is not None:
            for x, y, w, h in faces[:, :4] / scale:
                # Fit a square around the face for the dlib landmark predictor.
                side = (w + h) / 2
                proposals.append([round(x+(w-side)/2), round(y+(h-side)/2),
                                  round(side), round(side)])
    keep = cv2.dnn.NMSBoxes(proposals, [1.0]*len(proposals), .5, .35)
    for i in keep:
        x, y, w, h = proposals[i]
        if min(w,h) >= 30:
            yield dlib.rectangle(x,y,x+w-1,y+h-1)


def features(image, selfie=False):
    image = image.copy()
    max_side = REFERENCE_MAX_SIDE if selfie else 2048
    image.thumbnail((max_side, max_side))
    rgb = np.array(image)
    with _lock:
        hog, yunet, predictor, net = models()
        regions = list(boxes(rgb, hog, yunet))
        if selfie and (len(regions) != 1 or regions[0].width() < REFERENCE_MIN_FACE):
            return []
        if not regions:
            return []
        landmarks = dlib.full_object_detections()
        for rect in regions:
            landmarks.append(predictor(rgb,rect))
        return [np.asarray(v, dtype=np.float32) for v in
                net.compute_face_descriptor(rgb, landmarks, 0, .25)]
