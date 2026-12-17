import {
  AbsoluteFill,
  Sequence,
  Track,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio } from "@remotion/media";
import { B, S } from "./brand";
import { Hook, Pathway, Close, EndCardDocker } from "./Print";
import { Camera } from "./Camera";
import { z } from "zod";
import cues from "../cues.json";
export const schema = z.object({ grain: z.number().min(0).max(0.04) });
type Props = z.infer<typeof schema>;
function Page({ f }: { f: number }) {
  return f < 300 ? (
    <Hook f={f} />
  ) : f < 2250 ? (
    <Camera f={f} />
  ) : f < 2580 ? (
    <Pathway f={f} />
  ) : (
    <Close f={f} />
  );
}
function Picture({
  offset,
  short = false,
}: {
  offset: number;
  short?: boolean;
}) {
  const { fps } = useVideoConfig();
  const f = offset + (useCurrentFrame() * 60) / fps;
  const cut = short
    ? undefined
    : [300, 840, 1140, 1620, 2250, 2580].find((n) => f >= n - 14 && f < n + 14);
  if (!cut) return <Page f={f} />;
  const u = S(f, cut - 14, cut + 14),
    x = u * 128 - 8;
  const wide = cut === 300 || cut === 1620;
  return (
    <>
      <Page f={Math.min(cut - 1, f)} />
      <AbsoluteFill
        style={{ clipPath: `polygon(0 0,${x}% 0,${x - 8}% 100%,0 100%)` }}
      >
        <Page f={Math.max(f, cut)} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background: wide ? B.signal : B.paper,
          clipPath: `polygon(${x - (wide ? 10 : 4)}% 0,${x + 1}% 0,${x - 7}% 100%,${x - (wide ? 18 : 12)}% 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: B.ink,
          clipPath: `polygon(${x + 1}% 0,${x + 1.3}% 0,${x - 6.7}% 100%,${x - 7}% 100%)`,
        }}
      />
    </>
  );
}
function Stock({ grain }: { grain: number }) {
  return (
    <AbsoluteFill
      style={{
        backgroundImage: "url(" + staticFile("grain.png") + ")",
        opacity: grain,
        pointerEvents: "none",
      }}
    />
  );
}
export function Film({ grain }: Props) {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: B.paper, fontFamily: B.ui }}>
      <Track name="Line 03">
        <Sequence name="Knot" from={0} durationInFrames={5 * fps}>
          <Picture offset={0} />
        </Sequence>
        <Sequence name="Proof" from={5 * fps} durationInFrames={9 * fps}>
          <Picture offset={300} />
        </Sequence>
        <Sequence name="Workspace" from={14 * fps} durationInFrames={20 * fps}>
          <Picture offset={840} />
        </Sequence>
        <Sequence name="Trust" from={34 * fps} durationInFrames={9 * fps}>
          <Picture offset={2040} />
        </Sequence>
        <Sequence name="Lockup" from={43 * fps} durationInFrames={9 * fps}>
          <Picture offset={2580} />
        </Sequence>
      </Track>
      <Stock grain={grain} />
      <Audio src={staticFile("mix.wav")} />
    </AbsoluteFill>
  );
}
export function Cut({ grain }: Props) {
  let start = 0;
  return (
    <AbsoluteFill style={{ background: B.paper, fontFamily: B.ui }}>
      {cues.cut.map(([a, b]) => {
        const from = start;
        start += b - a;
        return (
          <Sequence
            key={a}
            name={String(a)}
            from={from}
            durationInFrames={b - a}
          >
            <Picture offset={a} short />
          </Sequence>
        );
      })}
      <Stock grain={grain} />
      <Audio src={staticFile("cut.wav")} />
    </AbsoluteFill>
  );
}
export function Docker({ grain }: Props) {
  return (
    <AbsoluteFill style={{ fontFamily: B.ui }}>
      <EndCardDocker f={useCurrentFrame()} />
      <Stock grain={grain} />
    </AbsoluteFill>
  );
}
