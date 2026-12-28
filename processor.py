"""Private inference service. The Express worker owns events, storage and jobs."""
from contextlib import asynccontextmanager
from base64 import b64encode
import logging

from fastapi import FastAPI, HTTPException, Request
from starlette.concurrency import run_in_threadpool

import alternate
import recovery
import vision

MB = 1024 ** 2


@asynccontextmanager
async def lifespan(app):
    logging.basicConfig(level=logging.INFO)
    vision.models()
    alternate.models()
    vision.cuda_recognizer()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


def encode(data):
    return b64encode(data).decode('ascii')


def process(raw):
    image = vision.decode(raw, upload=True)
    return {
        'image': encode(vision.jpeg(image)),
        'thumb': encode(vision.jpeg(image, 600)),
        'faces': [
            [sface.tolist(), deep.tolist(), bounds.tolist()]
            for sface, deep, bounds in recovery.paired_features(image)
        ],
    }


def reference(raw):
    image = vision.decode(raw, upload=True)
    vision.check_lighting(image)
    sf = vision.features(image, selfie=True, augment=True)
    deep = alternate.features(image, selfie=True)
    if not sf or not deep:
        raise ValueError('Choose a closer, front-facing photo with one person.')
    return {'faces': [[vector.tolist(), deep[0].tolist()] for vector in sf]}


def crop_preview(raw):
    image = vision.decode(raw, upload=True)
    return {'image': encode(vision.jpeg(image, 2400))}


async def run(request, operation):
    raw = bytearray()
    async for part in request.stream():
        if len(raw) + len(part) > 32 * MB:
            raise HTTPException(413, 'Photo exceeds 32 MiB.')
        raw.extend(part)
    try:
        return await run_in_threadpool(operation, raw)
    except (ValueError, OSError, SyntaxError, vision.Image.DecompressionBombError) as error:
        message = str(error) if isinstance(error, ValueError) else 'Couldn’t decode this photo.'
        raise HTTPException(422, message) from error


@app.post('/process')
async def process_photo(request: Request):
    return await run(request, process)


@app.post('/reference')
async def process_reference(request: Request):
    return await run(request, reference)


@app.post('/crop-preview')
async def process_crop_preview(request: Request):
    return await run(request, crop_preview)
