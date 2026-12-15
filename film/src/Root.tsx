import { Composition } from "remotion";
import { Film } from "./Composition";
export const RemotionRoot = () => (
  <>
    <Composition
      id="ResolveV2"
      component={Film}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={3120}
    />
    <Composition
      id="Feed"
      component={Film}
      width={1080}
      height={1350}
      fps={60}
      durationInFrames={3120}
    />
    <Composition
      id="Vertical"
      component={Film}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={3120}
    />
  </>
);
