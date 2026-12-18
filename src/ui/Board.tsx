import { Canvas, Circle, Group, Line, Path, Skia, type SkPath } from '@shopify/react-native-skia';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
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
import type { PegName, Pegs } from '../game/logic';
import { haptics } from './haptics';
import type { Theme } from './theme';

interface Props {
  geo: BoardGeometry;
  pegs: Pegs[];
  colors: string[];
  theme: Theme;
  locked: boolean;
  onMovePeg: (player: number, peg: PegName, target: number) => void;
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
  const { geo, pegs, colors, theme, locked, onMovePeg } = props;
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

  const toBoard = (x: number, y: number): Pt => ({ x: (x - offX) / scale, y: (y - offY) / scale });

  // Gesture callbacks read the latest handlers through a ref, refreshed after each render.
  const handlers = useRef({
    begin: (_x: number, _y: number) => {},
    update: (_x: number, _y: number) => {},
    end: () => {},
  });
  const latest: typeof handlers.current = {
    begin: (x, y) => {
      if (locked) return;
      const q = toBoard(x, y);
      const reach = Math.max(1.5, 26 / scale);
      let best: { player: number; peg: 0 | 1; d: number } | null = null;
      physical.forEach((pp, player) => {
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
      const { pos } = nearestPosition(geo, d.player, toBoard(x, y), startHoleOf(d.peg));
      if (pos !== d.pos) {
        haptics.tick();
        setDrag({ ...d, pos });
      }
    },
    end: () => {
      const d = dragRef.current;
      if (!d) return;
      setDrag(null);
      const [a, b] = physical[d.player];
      const mine = d.peg === 0 ? a : b;
      const other = d.peg === 0 ? b : a;
      if (d.pos === mine) return;
      // The dragged peg is the front peg only if it is strictly ahead of the other one.
      const role: PegName = mine > other ? 'front' : 'back';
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
  const track = useMemo(() => pathFrom(geo.trackPath), [geo]);
  // Lanes stop at the last hole; the game hole is shared.
  const lanes = useMemo(() => geo.lanePaths.map((l) => pathFrom(l.slice(0, -1))), [geo]);
  return (
    <Group>
      <Path
        path={track}
        color={theme.trackEdge}
        style="stroke"
        strokeWidth={geo.bandWidth + TRACK_EDGE}
        strokeCap="round"
        strokeJoin="round"
      />
      <Path path={track} color={theme.track} style="stroke" strokeWidth={geo.bandWidth} strokeCap="round" strokeJoin="round" />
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
      {geo.skunkLines.map(([a, b], i) => (
        <Line key={i} p1={a} p2={b} color={theme.skunk} strokeWidth={0.16} />
      ))}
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
 * It stops at hole 120, so it never bridges the gap to the detached game hole.
 */
function ProgressFill({ geo, player, color, opacity, pegs: [a, b] }: FillProps) {
  const lane = useMemo(() => pathFrom(geo.lanePaths[player]), [geo, player]);
  const progress = geo.laneProgress[player];
  const end = useDerivedValue(() => {
    const pos = Math.max(a.value, b.value);
    const i = Math.max(0, Math.min(119, Math.floor(pos)));
    const t = Math.max(0, Math.min(1, pos - i));
    return progress[i] + (progress[i + 1] - progress[i]) * t;
  });
  return (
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
