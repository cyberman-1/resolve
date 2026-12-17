import { Composition } from "remotion";
import { Film, Cut, Docker, schema } from "./Composition";
export const RemotionRoot = () => (
  <>
    <Composition
      id="Master"
      component={Film}
      schema={schema}
      defaultProps={{ grain: 0.02 }}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={3120}
    />
    <Composition
      id="Preview"
      component={Film}
      schema={schema}
      defaultProps={{ grain: 0.02 }}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={1560}
    />
    <Composition
      id="Feed"
      component={Film}
      schema={schema}
      defaultProps={{ grain: 0.02 }}
      width={1080}
      height={1350}
      fps={60}
      durationInFrames={3120}
    />
    <Composition
      id="Vertical"
      component={Film}
      schema={schema}
      defaultProps={{ grain: 0.02 }}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={3120}
    />
    <Composition
      id="Short"
      component={Cut}
      schema={schema}
      defaultProps={{ grain: 0.02 }}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={900}
    />
    <Composition
      id="EndCardDocker"
      component={Docker}
      schema={schema}
      defaultProps={{ grain: 0.02 }}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={360}
    />
  </>
);
