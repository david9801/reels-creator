import {Config} from '@remotion/cli/config';
// Sin GPU: WebGL por software (SwiftShader a través de ANGLE)
Config.setChromiumOpenGlRenderer('swangle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
