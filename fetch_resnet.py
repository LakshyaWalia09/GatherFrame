import bz2
import hashlib
from pathlib import Path
from urllib.request import urlopen

weights = {
    'dlib_face_recognition_resnet_model_v1': 'abb1f61041e434465855ce81c2bd546e830d28bcbed8d27ffbe5bb408b11553a',
    'shape_predictor_5_face_landmarks': '6e787bbebf5c9efdb793f6cd1f023230c4413306605f24f299f12869f95aa472',
}
if __name__ == '__main__':
    Path('models').mkdir(exist_ok=True)
    for name, digest in weights.items():
        path = Path('models', name + '.dat.bz2')
        if path.exists():
            data = path.read_bytes()
        else:
            url = 'https://raw.githubusercontent.com/davisking/dlib-models/master/' + path.name
            with urlopen(url, timeout=120) as response:
                data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f'Unexpected model hash for {name}')
        path.with_suffix('').write_bytes(bz2.decompress(data))
