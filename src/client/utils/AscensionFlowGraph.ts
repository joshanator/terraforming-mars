import dagre from '@dagrejs/dagre';
import {AscensionNodeId} from '@/common/roguelike/AscensionTree';
import {
  AscensionDisplayTile,
  AscensionFlowEdge,
  AscensionFlowNode,
  AscensionTileEdge,
  getAscensionDisplayTiles,
  getAscensionTileEdges,
  getAscensionTileNodeState,
  isAscensionBackwardEdge,
  isAscensionTileEdgeActive,
} from '@/common/roguelike/AscensionTreeDisplay';

export type {AscensionFlowEdge, AscensionFlowNode};

export const ASCENSION_NODE_WIDTH = 230;
export const ASCENSION_NODE_HEIGHT = 140;

const NODE_WIDTH = ASCENSION_NODE_WIDTH;
const NODE_HEIGHT = ASCENSION_NODE_HEIGHT;

export interface AscensionGraphBounds {
  width: number;
  height: number;
}

interface CachedAscensionLayout {
  positions: Map<string, {x: number; y: number}>;
  tileEdges: ReadonlyArray<{edge: AscensionTileEdge; backward: boolean}>;
}

const layoutCache = new WeakMap<ReadonlyArray<AscensionDisplayTile>, CachedAscensionLayout>();

function getOrComputeLayout(tiles: ReadonlyArray<AscensionDisplayTile>): CachedAscensionLayout {
  const cached = layoutCache.get(tiles);
  if (cached) {
    return cached;
  }

  const rawEdges = getAscensionTileEdges(tiles);
  const tileEdges = rawEdges.map((edge) => ({
    edge,
    backward: isAscensionBackwardEdge(edge, tiles),
  }));

  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: 'TB',
    nodesep: 38,
    ranksep: 86,
    marginx: 40,
    marginy: 40,
  });

  for (const tile of tiles) {
    graph.setNode(tile.id, {
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    });
  }

  for (const {edge, backward} of tileEdges) {
    if (!backward) {
      graph.setEdge(edge.fromTileId, edge.toTileId);
    }
  }

  dagre.layout(graph);

  const positions = new Map<string, {x: number; y: number}>();
  for (const tile of tiles) {
    const position = graph.node(tile.id);
    positions.set(tile.id, {
      x: position.x - NODE_WIDTH / 2,
      y: position.y - NODE_HEIGHT / 2,
    });
  }

  const result: CachedAscensionLayout = {positions, tileEdges};
  layoutCache.set(tiles, result);
  return result;
}

/** Canvas size for the laid-out ascension tree. */
export function getAscensionGraphBounds(nodes: ReadonlyArray<AscensionFlowNode>, padding = 56): AscensionGraphBounds {
  let width = padding * 2;
  let height = padding * 2;
  for (const node of nodes) {
    width = Math.max(width, node.position.x + NODE_WIDTH + padding);
    height = Math.max(height, node.position.y + NODE_HEIGHT + padding);
  }
  return {width, height};
}

/** Smooth SVG cubic Bezier path connecting two node positions. */
export function getAscensionEdgePath(
  from: {x: number; y: number},
  to: {x: number; y: number},
  backward = false,
): string {
  const x1 = from.x + NODE_WIDTH / 2;
  const y1 = from.y + NODE_HEIGHT;
  const x2 = to.x + NODE_WIDTH / 2;
  const y2 = to.y;
  if (backward || y2 < y1) {
    const bend = y1 + (y2 - y1) * 0.45;
    return `M ${x1} ${y1} C ${x1} ${bend}, ${x2} ${bend}, ${x2} ${y2}`;
  }
  const midY = y1 + (y2 - y1) * 0.5;
  return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
}

/** Build a laid-out ascension tree graph for the UI (caching static Dagre positions). */
export function buildAscensionFlowGraph(
  tiles: ReadonlyArray<AscensionDisplayTile> = getAscensionDisplayTiles(),
  unlockedNodeIds: ReadonlyArray<AscensionNodeId> = [],
  availablePoints = 0,
): {nodes: AscensionFlowNode[]; edges: AscensionFlowEdge[]} {
  const unlockedNodes = new Set(unlockedNodeIds);
  const {positions, tileEdges} = getOrComputeLayout(tiles);

  const nodes: AscensionFlowNode[] = tiles.map((tile) => ({
    id: tile.id,
    type: 'ascension',
    position: positions.get(tile.id) ?? {x: 0, y: 0},
    data: {
      tile,
      state: getAscensionTileNodeState(tile, unlockedNodes, unlockedNodeIds, availablePoints),
    },
  }));

  const edges: AscensionFlowEdge[] = tileEdges.map(({edge, backward}) => ({
    id: `${edge.fromTileId}->${edge.toTileId}`,
    source: edge.fromTileId,
    target: edge.toTileId,
    type: 'smoothstep',
    data: {
      edge,
      backward,
      active: isAscensionTileEdgeActive(edge, unlockedNodes),
    },
  }));

  return {nodes, edges};
}
