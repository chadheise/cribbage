import { Canvas, Circle, Group, Line, Path, RoundedRect, Skia, type SkPath } from '@shopify/react-native-skia';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import {
  FINISH_RADIUS,
  fitScale,
  HOLE_RADIUS,
  nearestPosition,
  PEG_RADIUS,
  pegPoint,
  TRACK_EDGE,
  type BoardGeometry,
  type Pt,
} from '../board/geometry';
import { dragPegs, type PegName, type Pegs } from '../game/logic';
import { haptics } from './haptics';
import type { Theme } from './theme';

interface Props {
  geo: BoardGeometry;
  /** Whether the board is drawn turned a quarter turn clockwise on the screen. */
  turned: boolean;
  pegs: Pegs[];
  colors: string[];
  theme: Theme;
  /** Which players' pegs can be dragged. */
  movable: boolean[];
  onMovePeg: (player: number, peg: PegName, target: number) => void;
  /** Reports the points a drag would add or remove as it moves, and null when it ends. */
  onDrag: (change: { player: number; delta: number } | null) => void;
}

/**
 * Each player has two physical pegs, A and B. Which one is "front" changes every hand
 * (leap-frogging), so we track physical pegs to animate the peg that actually moved.
 * Peg A rests in start hole 0, peg B in start hole 1.
 */
type Physical = [number, number];

function assignPhysical(prev: Physical, { front, back }: Pegs): Physical {
  const [a, b] = prev;
  const keep: Physical = [front, back];
  const swap: Physical = [back, front];
  const cost = (p: Physical) => Math.abs(p[0] - a) + Math.abs(p[1] - b);
  const moved = (p: Physical) => Number(p[0] !== a) + Number(p[1] !== b);
  const ck = cost(keep);
  const cs = cost(swap);
  if (ck !== cs) return ck < cs ? keep : swap;
  return moved(swap) < moved(keep) ? swap : keep;
}

const startHoleOf = (peg: 0 | 1): 'front' | 'back' => (peg === 0 ? 'front' : 'back');

function pathFrom(points: Pt[]): SkPath {
  const b = Skia.PathBuilder.Make();
  points.forEach((pt, i) => (i === 0 ? b.moveTo(pt.x, pt.y) : b.lineTo(pt.x, pt.y)));
  return b.detach();
}

function circles(points: Pt[], r: number): SkPath {
  const b = Skia.PathBuilder.Make();
  for (const pt of points) b.addCircle(pt.x, pt.y, r);
  return b.detach();
}

export function Board(props: Props) {
  const { geo, turned, pegs, colors, theme, movable, onMovePeg, onDrag } = props;
  const playerCount = geo.playerCount;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  const scale = size.w > 0 ? fitScale(geo, size.w, size.h) : 1;
  const offX = (size.w - geo.width * scale) / 2;
  const offY = (size.h - geo.height * scale) / 2;

  // Physical peg positions, updated from the previous ones whenever the score changes
  // (React's "adjust state when a prop changes" pattern).
  const [phys, setPhys] = useState(() => ({
    pegs,
    count: playerCount,
    value: pegs.slice(0, playerCount).map((p) => assignPhysical([0, 0], p)),
  }));
  let physical = phys.value;
  if (phys.pegs !== pegs || phys.count !== playerCount) {
    physical = pegs.slice(0, playerCount).map((p, i) => assignPhysical(phys.value[i] ?? [0, 0], p));
    setPhys({ pegs, count: playerCount, value: physical });
  }

  type Drag = { player: number; peg: 0 | 1; pos: number } | null;
  const [drag, setDragState] = useState<Drag>(null);
  // Gesture events can arrive faster than renders, so they read the drag through a ref.
  const dragRef = useRef<Drag>(null);
  const setDrag = (d: Drag) => {
    dragRef.current = d;
    setDragState(d);
  };

  const toBoard = (touchX: number, touchY: number): Pt => {
    // Native touches arrive in the board's own directions. On the web they're measured from the
    // top left of the turned board as it appears on screen, so turn them back.
    const [x, y] = turned && Platform.OS === 'web' ? [touchY, size.h - touchX] : [touchX, touchY];
    return { x: (x - offX) / scale, y: (y - offY) / scale };
  };

  /** A peg is the front peg only if it is strictly ahead of the player's other one. */
  const roleOf = (player: number, peg: 0 | 1): PegName =>
    physical[player][peg] > physical[player][1 - peg] ? 'front' : 'back';

  // Gesture callbacks read the latest handlers through a ref, refreshed after each render.
  const handlers = useRef({
    begin: (_x: number, _y: number) => {},
    update: (_x: number, _y: number) => {},
    end: () => {},
  });
  const latest: typeof handlers.current = {
    begin: (x, y) => {
      const q = toBoard(x, y);
      const reach = Math.max(1.5, 26 / scale);
      let best: { player: number; peg: 0 | 1; d: number } | null = null;
      physical.forEach((pp, player) => {
        if (!movable[player]) return;
        ([0, 1] as const).forEach((peg) => {
          const pt = pegPoint(geo, player, pp[peg], startHoleOf(peg));
          const d = Math.hypot(pt.x - q.x, pt.y - q.y);
          if (d < reach && (!best || d < best.d)) best = { player, peg, d };
        });
      });
      if (best) {
        const { player, peg } = best;
        haptics.tap();
        setDrag({ player, peg, pos: physical[player][peg] });
      }
    },
    update: (x, y) => {
      const d = dragRef.current;
      if (!d) return;
      const { pos } = nearestPosition(geo, d.player, toBoard(x, y), startHoleOf(d.peg), d.pos);
      if (pos !== d.pos) {
        haptics.tick();
        setDrag({ ...d, pos });
        const now = pegs[d.player];
        onDrag({ player: d.player, delta: dragPegs(now, roleOf(d.player, d.peg), pos).front - now.front });
      }
    },
    end: () => {
      const d = dragRef.current;
      if (!d) return;
      setDrag(null);
      onDrag(null);
      // The game can end mid-drag, when another player's winning hand is finished.
      if (d.pos === physical[d.player][d.peg] || !movable[d.player]) return;
      const role = roleOf(d.player, d.peg);
      // Leave the dragged peg where it was dropped, so the next update moves the right peg.
      const next = [...physical[d.player]] as Physical;
      next[d.peg] = d.pos;
      setPhys((prev) => ({ ...prev, value: prev.value.map((pp, i) => (i === d.player ? next : pp)) }));
      haptics.drop();
      onMovePeg(d.player, role, d.pos);
    },
  };
  useLayoutEffect(() => {
    handlers.current = latest;
  });

  const pan = usePanGesture({
    minDistance: 0,
    runOnJS: true,
    onBegin: (e) => handlers.current.begin(e.x, e.y),
    onUpdate: (e) => handlers.current.update(e.x, e.y),
    onFinalize: () => handlers.current.end(),
  });

  // Animated peg positions; always three players' worth so hook order never changes.
  const shown = [0, 1, 2].map((player): Physical => {
    const pp = physical[player] ?? [0, 0];
    return drag && drag.player === player ? withDrag(pp, drag.peg, drag.pos) : pp;
  });
  const isDragged = (player: number, peg: 0 | 1) => drag?.player === player && drag.peg === peg;
  const anim: [SharedValue<number>, SharedValue<number>][] = [
    [useAnimatedPos(shown[0][0], isDragged(0, 0)), useAnimatedPos(shown[0][1], isDragged(0, 1))],
    [useAnimatedPos(shown[1][0], isDragged(1, 0)), useAnimatedPos(shown[1][1], isDragged(1, 1))],
    [useAnimatedPos(shown[2][0], isDragged(2, 0)), useAnimatedPos(shown[2][1], isDragged(2, 1))],
  ];
  const players = physical.map((_, i) => i);

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.fill} onLayout={onLayout}>
        {size.w > 0 && (
          <Canvas style={styles.fill}>
            <Group transform={[{ translateX: offX }, { translateY: offY }, { scale }]}>
              <BoardBase geo={geo} theme={theme} colors={colors} />
              {players.map((player) => (
                <ProgressFill
                  key={player}
                  geo={geo}
                  player={player}
                  color={colors[player]}
                  opacity={theme.fillOpacity}
                  pegs={anim[player]}
                />
              ))}
              <SkunkLines geo={geo} theme={theme} />
              <BoardHoles geo={geo} theme={theme} />
              {players.map((player) => {
                const dragging = drag?.player === player ? drag.peg : null;
                const [a, b] = shown[player];
                // Keep the moving or front peg on top.
                const order: (0 | 1)[] = dragging === 0 || (dragging === null && a > b) ? [1, 0] : [0, 1];
                return order.map((peg) => (
                  <Peg
                    key={`${player}-${peg}`}
                    geo={geo}
                    player={player}
                    peg={peg}
                    pos={anim[player][peg]}
                    color={colors[player]}
                    lifted={dragging === peg}
                    theme={theme}
                  />
                ));
              })}
            </Group>
          </Canvas>
        )}
      </View>
    </GestureDetector>
  );
}

function withDrag(pp: Physical, peg: 0 | 1, pos: number): Physical {
  const next = [...pp] as Physical;
  next[peg] = pos;
  return next;
}

/** The track, with each player's lane tinted in their colour like a painted board. */
const BoardBase = memo(function BoardBase({ geo, theme, colors }: { geo: BoardGeometry; theme: Theme; colors: string[] }) {
  const tracks = useMemo(() => geo.trackPaths.map(pathFrom), [geo]);
  const rect = geo.trackRect;
  const edge = TRACK_EDGE / 2;
  // Lanes stop at the last hole; the game hole is shared.
  const lanes = useMemo(() => geo.lanePaths.map((l) => pathFrom(l.slice(0, -1))), [geo]);
  return (
    <Group>
      {rect && (
        <>
          <RoundedRect
            x={rect.x - edge}
            y={rect.y - edge}
            width={rect.width + 2 * edge}
            height={rect.height + 2 * edge}
            r={rect.r + edge}
            color={theme.trackEdge}
          />
          <RoundedRect x={rect.x} y={rect.y} width={rect.width} height={rect.height} r={rect.r} color={theme.track} />
        </>
      )}
      {tracks.map((track, i) => (
        <Path
          key={`edge-${i}`}
          path={track}
          color={theme.trackEdge}
          style="stroke"
          strokeWidth={geo.bandWidth + TRACK_EDGE}
          strokeCap="round"
          strokeJoin="round"
        />
      ))}
      {tracks.map((track, i) => (
        <Path
          key={`band-${i}`}
          path={track}
          color={theme.track}
          style="stroke"
          strokeWidth={geo.bandWidth}
          strokeCap="round"
          strokeJoin="round"
        />
      ))}
      {lanes.map((lane, i) => (
        <Path
          key={i}
          path={lane}
          color={colors[i]}
          opacity={theme.laneTint}
          style="stroke"
          strokeWidth={1.1}
          strokeCap="round"
          strokeJoin="round"
        />
      ))}
    </Group>
  );
});

/**
 * The skunk lines, drawn over the progress fills: two lines at 60 (double skunk), one at
 * 90 (skunk). On the classic board they mark its two ends. They fit in the gap between groups, clear of the pegs either side.
 */
const SkunkLines = memo(function SkunkLines({ geo, theme }: { geo: BoardGeometry; theme: Theme }) {
  return (
    <Group>
      {geo.skunkLines.map(([a, b], i) => {
        const double = i === 0;
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        // Unit vector along the track, to set the double line's two strokes apart.
        const along = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
        const shift = (p: Pt, d: number): Pt => ({ x: p.x + along.x * d, y: p.y + along.y * d });
        return (
          <Group key={i}>
            <Line p1={a} p2={b} color={theme.skunkCasing} strokeWidth={double ? 0.86 : 0.64} strokeCap="round" />
            {(double ? [-0.2, 0.2] : [0]).map((d) => (
              <Line
                key={d}
                p1={shift(a, d)}
                p2={shift(b, d)}
                color={theme.skunkLine}
                strokeWidth={double ? 0.22 : 0.36}
                strokeCap="round"
              />
            ))}
          </Group>
        );
      })}
    </Group>
  );
});

const BoardHoles = memo(function BoardHoles({ geo, theme }: { geo: BoardGeometry; theme: Theme }) {
  const holes = useMemo(
    () => circles([...geo.holes.flatMap((h) => h.slice(1)), ...geo.startHoles.flat()], HOLE_RADIUS),
    [geo],
  );
  return (
    <Group>
      <Path path={holes} color={theme.hole} />
      <Circle cx={geo.finish.x} cy={geo.finish.y} r={FINISH_RADIUS} color={theme.track} />
      <Circle cx={geo.finish.x} cy={geo.finish.y} r={0.55} color={theme.hole} />
      <Circle cx={geo.finish.x} cy={geo.finish.y} r={FINISH_RADIUS} color={theme.trackEdge} style="stroke" strokeWidth={0.12} />
    </Group>
  );
});

interface FillProps {
  geo: BoardGeometry;
  player: number;
  color: string;
  opacity: number;
  pegs: [SharedValue<number>, SharedValue<number>];
}

/**
 * Colours the player's lane from the start up to their front peg, like a progress bar.
 * It stops at hole 120, so it never bridges the gap to the detached game hole. On a board
 * pegged twice round, it shows the lap under way, over the whole lane shaded for the first.
 */
function ProgressFill({ geo, player, color, opacity, pegs: [a, b] }: FillProps) {
  const lane = useMemo(() => pathFrom(geo.lanePaths[player]), [geo, player]);
  const progress = geo.laneProgress[player];
  const twoLaps = geo.laps === 2;
  const end = useDerivedValue(() => {
    const pos = Math.max(a.value, b.value);
    const i = Math.max(0, Math.min(119, Math.floor(pos)));
    const t = Math.max(0, Math.min(1, pos - i));
    // From hole 60 the second lap starts again from the start.
    const from = twoLaps && i === 60 ? 0 : progress[i];
    return from + (progress[i + 1] - from) * t;
  });
  const firstLapDone = useDerivedValue(() => (twoLaps && Math.max(a.value, b.value) > 60 ? opacity * 0.45 : 0));
  return (
    <Group>
      {twoLaps && (
        <Path
          path={lane}
          color={color}
          opacity={firstLapDone}
          style="stroke"
          strokeWidth={1.0}
          strokeCap="round"
          strokeJoin="round"
          start={0}
          end={progress[60]}
        />
      )}
      <Path
        path={lane}
        color={color}
        opacity={opacity}
        style="stroke"
        strokeWidth={1.0}
        strokeCap="round"
        strokeJoin="round"
        start={0}
        end={end}
      />
    </Group>
  );
}

function useAnimatedPos(target: number, immediate: boolean) {
  const pos = useSharedValue(target);
  useEffect(() => {
    if (immediate) {
      pos.value = withTiming(target, { duration: 60 });
    } else {
      const distance = Math.abs(target - pos.value);
      pos.value = withTiming(target, { duration: Math.min(700, 180 + distance * 18) });
    }
  }, [target, immediate, pos]);
  return pos;
}

interface PegProps {
  geo: BoardGeometry;
  player: number;
  peg: 0 | 1;
  pos: SharedValue<number>;
  color: string;
  lifted: boolean;
  theme: Theme;
}

function Peg({ geo, player, peg, pos, color, lifted, theme }: PegProps) {
  // Lookup table of hole centres for this peg (index = position 0..121).
  const table = useMemo(() => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= 121; i++) {
      const p = pegPoint(geo, player, i, startHoleOf(peg));
      xs.push(p.x);
      ys.push(p.y);
    }
    return { xs, ys };
  }, [geo, player, peg]);

  const cx = useDerivedValue(() => {
    const v = pos.value;
    const i = Math.max(0, Math.min(120, Math.floor(v)));
    const t = Math.max(0, Math.min(1, v - i));
    return table.xs[i] + (table.xs[i + 1] - table.xs[i]) * t;
  });
  const cy = useDerivedValue(() => {
    const v = pos.value;
    const i = Math.max(0, Math.min(120, Math.floor(v)));
    const t = Math.max(0, Math.min(1, v - i));
    return table.ys[i] + (table.ys[i + 1] - table.ys[i]) * t;
  });
  const shadowY = useDerivedValue(() => cy.value + (lifted ? 0.35 : 0.12));
  const r = lifted ? PEG_RADIUS * 1.35 : PEG_RADIUS;

  return (
    <Group>
      <Circle cx={cx} cy={shadowY} r={r} color="rgba(0,0,0,0.35)" />
      <Circle cx={cx} cy={cy} r={r} color={color} />
      <Circle
        cx={cx}
        cy={cy}
        r={r}
        color={theme.dark ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.75)'}
        style="stroke"
        strokeWidth={0.09}
      />
    </Group>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
