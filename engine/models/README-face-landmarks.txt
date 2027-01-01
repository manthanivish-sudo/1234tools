face-landmarks-478.onnx, face-blendshapes-52.onnx
  The landmark and expression models of MediaPipe's Face Landmarker
  (Google), from
    https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
  Licence: Apache-2.0, saved beside this file as LICENSE-mediapipe.txt.
  Changes: converted from TFLite to ONNX (tf2onnx 1.18, opset 17) on
  1 January 2027, the weights kept as 16-bit floats and cast to 32-bit
  when the model loads. On random input the outputs are within 0.0003 of
  TFLite's.
  Used by engine/img-passport-checks.js. MediaPipe's own web runtime is
  not served: @mediapipe/tasks-vision 1.5.0 contains a Google logging
  address (odml.pa.googleapis.com), and this site sends nothing out.

glasses-strip-96x44.onnx
  Glasses or no glasses, from a levelled 96x44 grey strip of the eyes.
  Ours: a small convolutional network trained on 1 January 2027 on about
  8,300 photos of FairFace (Karkkainen and Joo, CC BY 4.0,
  https://github.com/joojs/fairface), labelled by OpenAI's CLIP ViT-B/32
  (MIT) and one round of self-training. No photo is stored in it.
  How it was measured: build/passport/README.md.
