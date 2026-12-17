const { Input, ALL_FORMATS, FilePathSource } = require("mediabunny");
(async () => {
  for (const path of process.argv.slice(2)) {
    const media = new Input({
      formats: ALL_FORMATS,
      source: new FilePathSource(path),
    });
    try {
      const video = await media.getPrimaryVideoTrack(),
        audio = await media.getPrimaryAudioTrack();
      console.log(
        path,
        video && [video.displayWidth, video.displayHeight],
        audio?.sampleRate,
        await media.computeDuration(),
      );
    } finally {
      media.dispose();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
