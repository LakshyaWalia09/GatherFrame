"""Run the existing SFace model on CUDA using the same input as OpenCV."""
import cv2
import onnxruntime as ort


class CudaSFace:
    def __init__(self, model_path):
        ort.preload_dlls(directory='')
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.log_severity_level = 3
        self.session = ort.InferenceSession(str(model_path), sess_options=options, providers=[
            ('CUDAExecutionProvider', {
                'cudnn_conv_algo_search': 'HEURISTIC',
                'gpu_mem_limit': str(1024**3),
                'use_tf32': '0',
            }),
            'CPUExecutionProvider',
        ])
        if self.session.get_providers()[0] != 'CUDAExecutionProvider':
            raise RuntimeError('The CUDA execution provider could not start.')
        self.session.disable_fallback()
        self.input_name = self.session.get_inputs()[0].name

    def feature(self, aligned):
        blob = cv2.dnn.blobFromImage(aligned, size=(112,112), swapRB=True)
        return self.session.run(None, {self.input_name: blob})[0]
