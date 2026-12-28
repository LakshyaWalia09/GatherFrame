"""Download known OpenCV Zoo weights, checking content before activation."""
import hashlib
from pathlib import Path
from urllib.request import urlopen

BASE = 'https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/'
WEIGHTS = {
    'sface': ('face_recognition_sface', '2021dec', '0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79'),
    'yunet': ('face_detection_yunet', '2023mar', '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'),
}
if __name__ == '__main__':
    Path('models').mkdir(exist_ok=True)
    for name, (folder, version, digest) in WEIGHTS.items():
        target = Path('models', name+'.onnx')
        if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest() == digest:
            continue
        with urlopen(f'{BASE}{folder}/{folder}_{version}.onnx', timeout=120) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise RuntimeError(f'Unexpected {name} weights')
        target.write_bytes(data)
