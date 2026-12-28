"""Find small faces and keep both model descriptors attached to the same face."""
import cv2
import dlib
import numpy as np

import alternate
import vision


def detection_views(image):
    width, height = image.size
    for size in (1600, 640):
        view = image.copy()
        view.thumbnail((size, size))
        yield view, (0, 0, width / view.width, height / view.height)

    # Overlap the tiles so a face on a boundary also appears intact in a tile.
    if max(width, height) > 1600 and min(width, height) > 640:
        tile_width, tile_height = round(width * .60), round(height * .60)
        for left in (0, width - tile_width):
            for top in (0, height - tile_height):
                tile = image.crop((left, top, left + tile_width, top + tile_height))
                tile.thumbnail((1600, 1600))
                yield tile, (left, top, tile_width / tile.width, tile_height / tile.height)


def located_features(image):
    image = image.copy()
    image.thumbnail((3200, 3200))
    rgb = np.array(image)
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    candidates = []
    detector, recognizer = vision.models()
    with vision.lock:
        for view, (left, top, sx, sy) in detection_views(image):
            detector.setInputSize(view.size)
            _, faces = detector.detect(cv2.cvtColor(np.asarray(view), cv2.COLOR_RGB2BGR))
            if faces is None:
                continue
            for face in faces:
                # A detector may find smaller faces than the descriptors can use.
                if min(face[2:4]) < 22:
                    continue
                face[:14:2] *= sx
                face[1:14:2] *= sy
                face[0:2] += (left, top)
                face[4:14:2] += left
                face[5:14:2] += top
                candidates.append(face)
        if not candidates:
            return rgb, [], []
        keep = cv2.dnn.NMSBoxes([f[:4].tolist() for f in candidates],
                                [float(f[-1]) for f in candidates], .79, .4)
        faces = [candidates[i] for i in keep]
        sf = []
        for face in faces:
            chip = recognizer.alignCrop(bgr, face)
            sf.append(vision.face_vector(recognizer, chip))

    return rgb, faces, sf


def paired_features(image):
    rgb, faces, sf = located_features(image)
    if not faces:
        return []
    with alternate._lock:
        _, _, predictor, net = alternate.models()
        landmarks = dlib.full_object_detections()
        for face in faces:
            landmarks.append(predictor(rgb, alternate.square_region(face[:4])))
        deep = net.compute_face_descriptor(rgb, landmarks, 0, .25)
    # Store normalized bounds so old and new thumbnails can use the same crop.
    dimensions = np.array([rgb.shape[1], rgb.shape[0]] * 2)
    return [
        (first, np.asarray(second, dtype=np.float32), face[:4] / dimensions)
        for first, second, face in zip(sf, deep, faces)
    ]
