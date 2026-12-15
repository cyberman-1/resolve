import {
  AbsoluteFill,
  Sequence,
  Track,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { Audio } from "@remotion/media";
import { B, S } from "./brand";
import { Hook, Local, Close } from "./Print";
import { Camera } from "./Camera";
function Binding() {
  const f = useCurrentFrame();
  const cut = [150, 660, 1560, 2340, 2610, 2850].find(
    (c) => f >= c - 11 && f <= c + 11,
  );
  if (!cut) return null;
  const across = [150, 900, 1560, 2340, 2850].includes(cut);
  const a = S(f, cut - 11, cut),
    b = S(f, cut, cut + 11);
  return (
    <AbsoluteFill
      style={{
        background: across
          ? B.signal
          : cut >= 1830 && cut <= 2100
            ? "#14191e"
            : B.sheet,
        clipPath: across
          ? `inset(0 ${(1 - a) * 100}% 0 ${b * 100}%)`
          : `inset(${(1 - a) * 100}% 0 ${b * 100}% 0)`,
      }}
    />
  );
}
export function Film() {
  return (
    <AbsoluteFill style={{ background: B.paper, fontFamily: B.ui }}>
      <Track name="Line 03">
        <Sequence name="Forty-five" from={0} durationInFrames={150}>
          <Hook />
        </Sequence>
        <Sequence name="Hero" from={150} durationInFrames={240}>
          <Camera n={1} />
        </Sequence>
        <Sequence name="Compare" from={390} durationInFrames={270}>
          <Camera n={2} />
        </Sequence>
        <Sequence name="Decision" from={660} durationInFrames={240}>
          <Camera n={3} />
        </Sequence>
        <Sequence name="Proof" from={900} durationInFrames={180}>
          <Camera n={4} />
        </Sequence>
        <Sequence name="Owner missing" from={1080} durationInFrames={180}>
          <Camera n={5} />
        </Sequence>
        <Sequence name="Edit" from={1260} durationInFrames={300}>
          <Camera n={6} />
        </Sequence>
        <Sequence name="Search" from={1560} durationInFrames={270}>
          <Camera n={7} />
        </Sequence>
        <Sequence name="Log" from={1830} durationInFrames={270}>
          <Camera n={8} />
        </Sequence>
        <Sequence name="Export" from={2100} durationInFrames={240}>
          <Camera n={9} />
        </Sequence>
        <Sequence name="Offline" from={2340} durationInFrames={270}>
          <Camera n={10} />
        </Sequence>
        <Sequence name="Local" from={2610} durationInFrames={240}>
          <Local />
        </Sequence>
        <Sequence name="Lockup" from={2850} durationInFrames={270}>
          <Close />
        </Sequence>
      </Track>
      <Binding />
      <AbsoluteFill
        style={{
          backgroundImage: "url(" + staticFile("grain.png") + ")",
          opacity: 0.029,
        }}
      />
      <Audio src={staticFile("guide.m4a")} />
    </AbsoluteFill>
  );
}
