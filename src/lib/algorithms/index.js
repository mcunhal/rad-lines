import { generateIterations } from '../generator';
import { describePenRule } from '../pens';
import { buildPrettyFormula } from '../prettyFormula';
import { createSafeguard } from '../safeguard';
import { generateParameterGrid } from '../parameterGrid';
import { applyHiddenLineOcclusion } from './occlusion';
import { generateSuperformula, SUPERFORMULA_PRESETS } from './superformula';
import { generateHarmonograph, HARMONOGRAPH_PRESETS } from './harmonograph';
import { generateLSystem, LSYSTEM_PRESETS } from './lsystem';
import { generateDifferentialGrowth } from './differentialGrowth';
import { generateFlowField } from './flowField';
import { generateFlowLines, FLOW_LINES_PRESETS, generateRandomFlowFormula } from './flowLines';
import { generateAttractor, ATTRACTOR_PRESETS } from './attractor';
import { generateReactionDiffusion, RD_PRESETS } from './reactionDiffusion';
import { generateTilings } from './tilings';
import { generateVoronoiTsp } from './voronoiTsp';

export const ALGORITHMS = [
  {
    id: 'rad-lines',
    name: 'Rad Lines (Polygons & Formulas)',
    shortDesc: 'Classic formula-driven polygons, curves & custom SVG paths.',
    usesRadFormulas: true,
    usesQuantity: true,
  },
  {
    id: 'superformula',
    name: 'Superformula & Rose Curves',
    shortDesc: 'Gielis parametric polar superformula & Rhodonea petal curves.',
    usesRadFormulas: true,
    usesQuantity: true,
  },
  {
    id: 'harmonograph',
    name: 'Harmonograph & Spirograph',
    shortDesc: 'Damped 4-pendulum harmonographs, hypotrochoids & epitrochoids.',
    usesRadFormulas: false,
    usesQuantity: true,
  },
  {
    id: 'lsystem',
    name: 'L-Systems & Fractals',
    shortDesc: 'Hilbert, Gosper, Dragon, Koch, Peano, Sierpinski & botanical L-systems.',
    usesRadFormulas: false,
    usesQuantity: true,
  },
  {
    id: 'differential-growth',
    name: 'Differential Growth Contours',
    shortDesc: 'Iterative organic coral & lichen growth rings with spatial repulsion.',
    usesRadFormulas: false,
    usesQuantity: true,
  },
  {
    id: 'flow-field',
    name: 'Flow Fields (Curl / Noise / Formula)',
    shortDesc: 'Divergence-free curl noise, FBM & formula vector-field streamlines.',
    usesRadFormulas: false,
    usesQuantity: true,
  },
  {
    id: 'flow-lines',
    name: 'Flow Lines (msurguy Vector Formulas)',
    shortDesc: 'Evenly-spaced Jobard-Lefer streamlines from custom vx(x,y) & vy(x,y) formulas.',
    usesRadFormulas: false,
    usesQuantity: false,
  },
  {
    id: 'attractor',
    name: 'Strange Attractors & Chaos',
    shortDesc: 'Lorenz 3D, Aizawa 3D, Clifford, Peter de Jong & Ikeda attractors.',
    usesRadFormulas: false,
    usesQuantity: true,
  },
  {
    id: 'reaction-diffusion',
    name: 'Reaction-Diffusion (Gray-Scott)',
    shortDesc: 'Turing pattern PDE simulation extracted as Marching Squares isolines.',
    usesRadFormulas: false,
    usesQuantity: false,
  },
  {
    id: 'tilings',
    name: 'Truchet, Penrose & Isometric Tilings',
    shortDesc: 'Multi-scale quadtree Truchet arcs, Penrose P3 rhombi & isometric cubes.',
    usesRadFormulas: false,
    usesQuantity: false,
  },
  {
    id: 'voronoi-tsp',
    name: 'Voronoi, Delaunay & TSP Art',
    shortDesc: 'Weighted Lloyd Voronoi cells, Delaunay mesh, stipple spirals & single-line TSP.',
    usesRadFormulas: false,
    usesQuantity: true,
  },
];

export function createDefaultAlgoConfigs() {
  return {
    superformula: {
      preset: 'starfish',
      mode: 'superformula',
      mFormula: '5',
      n1Formula: '0.4 + t * 1.2',
      n2Formula: '1.7',
      n3Formula: '1.7',
      a: 1,
      b: 1,
      roseP: 5,
      roseQ: 3,
      roseOffset: 0.25,
      samples: 220,
    },
    harmonograph: {
      preset: 'lateral',
      mode: 'harmonograph',
      f1: 2.01,
      f2: 3.0,
      f3: 3.02,
      f4: 2.0,
      p1: 0,
      p2: 90,
      p3: 45,
      p4: 0,
      damping: 0.008,
      turns: 45,
      R: 7.0,
      r: 2.1,
      d: 3.8,
    },
    lsystem: {
      preset: 'hilbert',
      axiom: LSYSTEM_PRESETS.hilbert.axiom,
      rules: LSYSTEM_PRESETS.hilbert.rules,
      angle: LSYSTEM_PRESETS.hilbert.angle,
      depth: LSYSTEM_PRESETS.hilbert.depth,
      startAngle: LSYSTEM_PRESETS.hilbert.startAngle,
      drawSymbols: LSYSTEM_PRESETS.hilbert.drawSymbols,
      renderMode: 'chunks', // 'chunks' | 'generations'
    },
    'differential-growth': {
      stepsPerContour: 5,
      repulsionRadius: 1.1,
      maxEdgeLen: 0.45,
      growthForce: 0.32,
      noiseStrength: 0.25,
      initialNodes: 36,
    },
    'flow-field': {
      fieldType: 'curl', // 'curl' | 'noise' | 'formula'
      seedLayout: 'grid', // 'grid' | 'random' | 'ring'
      noiseScale: 0.14,
      octaves: 2,
      stepSizeCm: 0.2,
      maxSteps: 85,
      minSpacingCm: 0.28,
      angleFormula: 'sin(x * 0.4) * cos(y * 0.4) * 3.14',
    },
    'flow-lines': {
      preset: 'classic',
      xFormula: FLOW_LINES_PRESETS.classic.xFormula,
      yFormula: FLOW_LINES_PRESETS.classic.yFormula,
      bound: FLOW_LINES_PRESETS.classic.bound,
      dSep: FLOW_LINES_PRESETS.classic.dSep,
      dTestRatio: FLOW_LINES_PRESETS.classic.dTestRatio,
      timeStep: FLOW_LINES_PRESETS.classic.timeStep,
      maxSteps: FLOW_LINES_PRESETS.classic.maxSteps,
      simplification: FLOW_LINES_PRESETS.classic.simplification,
    },
    attractor: {
      attractorType: 'lorenz',
      a: ATTRACTOR_PRESETS.lorenz.a,
      b: ATTRACTOR_PRESETS.lorenz.b,
      c: ATTRACTOR_PRESETS.lorenz.c,
      d: ATTRACTOR_PRESETS.lorenz.d,
      yaw: ATTRACTOR_PRESETS.lorenz.yaw,
      pitch: ATTRACTOR_PRESETS.lorenz.pitch,
      totalSteps: ATTRACTOR_PRESETS.lorenz.totalSteps,
      style: ATTRACTOR_PRESETS.lorenz.style,
    },
    'reaction-diffusion': {
      preset: 'coral',
      feed: RD_PRESETS.coral.feed,
      kill: RD_PRESETS.coral.kill,
      steps: RD_PRESETS.coral.steps,
      levels: 3,
      smoothPasses: 1,
      resolution: 88,
    },
    tilings: {
      tilingType: 'multiscale-truchet', // 'multiscale-truchet' | 'diagonal-truchet' | 'penrose' | 'isometric'
      gridSize: 8,
      subdivisions: 3,
      splitProb: 0.48,
      concentricArcs: 2,
      showArcs: true,
    },
    'voronoi-tsp': {
      outputMode: 'voronoi', // 'voronoi' | 'delaunay' | 'tsp' | 'stipple'
      distribution: 'noise', // 'noise' | 'phyllotaxis' | 'radial'
      pointCount: 140,
      lloydIterations: 4,
      cellInset: 0.06,
      imageDensity: null,
      imageName: '',
    },
  };
}

export {
  SUPERFORMULA_PRESETS,
  HARMONOGRAPH_PRESETS,
  LSYSTEM_PRESETS,
  FLOW_LINES_PRESETS,
  generateRandomFlowFormula,
  ATTRACTOR_PRESETS,
  RD_PRESETS,
};

function runSingleArtwork(params) {
  const {
    algorithm = 'rad-lines',
    algoConfigs = {},
    occlusionEnabled = false,
    occlusionOrder = 'firstOnTop',
    safeguard = createSafeguard(),
  } = params;
  const algoConfig = algoConfigs[algorithm] || {};
  const payload = { ...params, algoConfig, safeguard };

  let result;
  switch (algorithm) {
    case 'superformula':
      result = generateSuperformula(payload);
      break;
    case 'harmonograph':
      result = generateHarmonograph(payload);
      break;
    case 'lsystem':
      result = generateLSystem(payload);
      break;
    case 'differential-growth':
      result = generateDifferentialGrowth(payload);
      break;
    case 'flow-field':
      result = generateFlowField(payload);
      break;
    case 'flow-lines':
      result = generateFlowLines(payload);
      break;
    case 'attractor':
      result = generateAttractor(payload);
      break;
    case 'reaction-diffusion':
      result = generateReactionDiffusion(payload);
      break;
    case 'tilings':
      result = generateTilings(payload);
      break;
    case 'voronoi-tsp':
      result = generateVoronoiTsp(payload);
      break;
    case 'rad-lines':
    default:
      result = generateIterations(payload);
      break;
  }

  if (occlusionEnabled && result && Array.isArray(result.items) && result.items.length > 1) {
    result = {
      ...result,
      items: applyHiddenLineOcclusion(result.items, { order: occlusionOrder }),
    };
  }

  if (result) {
    const itemCount = Array.isArray(result.items) ? result.items.length : 0;
    const penRule =
      (result.formulaSummary && result.formulaSummary.penRule) ||
      describePenRule({
        pens: params.pens,
        penMode: params.penMode,
        penStep: params.penStep,
        penFormula: params.penFormula,
        quantity: itemCount,
      });
    const extra = {
      itemCount,
      thresholds: result.formulaSummary && result.formulaSummary.thresholds,
      gridW: result.formulaSummary && result.formulaSummary.gridW,
      gridH: result.formulaSummary && result.formulaSummary.gridH,
      presetLabel: result.formulaSummary && result.formulaSummary.presetLabel,
    };
    const pretty = buildPrettyFormula(algorithm, { ...payload, penRule }, extra);
    result = {
      ...result,
      formulaSummary: {
        ...(result.formulaSummary || {}),
        ...pretty,
        penRule,
      },
      safeguard: safeguard.getStats(),
    };
  }

  return result;
}

export function generateArtwork(params) {
  if (params && params.parameterGrid && params.parameterGrid.enabled) {
    return generateParameterGrid(params, params.parameterGrid, runSingleArtwork);
  }
  return runSingleArtwork(params);
}
