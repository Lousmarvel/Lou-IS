import { generateUnusablePasswordHash } from './auth.ts';
import type {
  BrainstormApproach,
  StoredAnswer,
  StoredBoard,
  StoredBrainstormIdea,
  StoredBrainstormReply,
  StoredBrainstormSession,
  StoredCategory,
  StoredComment,
  StoredCommunity,
  StoredCommunityMember,
  StoredCommunityPost,
  StoredDirectMessage,
  StoredFollow,
  StoredLike,
  StoredPin,
  StoredPollVote,
  StoredQuestion,
  StoredThought,
  StoredThoughtBookmark,
  StoredThoughtLike,
  StoredThoughtRepost,
  StoredThreadComment,
  StoredTopicFollow,
  StoredUser,
  StoredVote,
} from './seed.ts';

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3_600_000).toISOString();
}
function daysAgo(d: number): string {
  return new Date(Date.now() - d * 86_400_000).toISOString();
}
function daysAhead(d: number): string {
  return new Date(Date.now() + d * 86_400_000).toISOString();
}

export const EXPANSION_CATEGORIES: StoredCategory[] = [
  { id: 'cat-physics', slug: 'physics', name: 'Physics', description: 'Optics, quantum mechanics, thermodynamics, astrophysics, and field experiments.' },
  { id: 'cat-mathematics', slug: 'mathematics', name: 'Mathematics', description: 'Probability, topology, Fourier analysis, number theory, and proofs.' },
  { id: 'cat-chemistry', slug: 'chemistry', name: 'Chemistry', description: 'Crystallography, organic synthesis, electrochemistry, and molecular structure.' },
  { id: 'cat-cs', slug: 'computer-science', name: 'Computer Science', description: 'Algorithms, transformers, distributed systems, compilers, and complexity.' },
  { id: 'cat-engineering', slug: 'engineering', name: 'Engineering', description: 'Turbomachinery, materials, robotics, structural design, and control loops.' },
  { id: 'cat-medicine', slug: 'medicine', name: 'Medicine & Health', description: 'Cardiology, microscopy, epidemiology, biomedical imaging, and clinical studies.' },
  { id: 'cat-economics', slug: 'economics', name: 'Economics', description: 'Market microstructure, game theory, macro policy, and behavioral models.' },
  { id: 'cat-law', slug: 'law', name: 'Law & Policy', description: 'Constitutional frameworks, IP doctrine, antitrust, and comparative jurisprudence.' },
  { id: 'cat-humanities', slug: 'humanities', name: 'Humanities', description: 'History of science, philosophy, literature, classics, and visual archives.' },
];

// Deterministic pseudo-random helper so seeds stay natural and reproducible
function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface ProfileSpec {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  interests: string[];
  reputation: number;
  joinedDaysAgo: number;
}

const PROFILE_SPECS: ProfileSpec[] = [
  { id: 'du-1', username: 'nadia.farouk', displayName: 'Nadia Farouk', bio: 'Experimental optics PhD candidate in Delft. Currently arguing with alignment screws and interferometers more than people.', interests: ['Physics', 'Optics', 'Photonics'], reputation: 612, joinedDaysAgo: 210 },
  { id: 'du-2', username: 'tomas.kolar', displayName: 'Tomáš Kolář', bio: 'Applied mathematician writing notes on spectral methods, PDEs, and why every signal looks simpler in frequency space.', interests: ['Mathematics', 'Fourier Analysis', 'PDEs'], reputation: 488, joinedDaysAgo: 194 },
  { id: 'du-3', username: 'priya.nair', displayName: 'Priya Nair', bio: 'Inorganic chemist growing way too many copper sulfate crystals on the office windowsill. X-ray diffraction nerd.', interests: ['Chemistry', 'Crystallography', 'Materials'], reputation: 534, joinedDaysAgo: 185 },
  { id: 'du-4', username: 'devon.brooks', displayName: 'Devon Brooks', bio: 'Distributed systems engineer & part-time complexity theory enthusiast. If your latency graph has cliffs, send me a trace.', interests: ['Computer Science', 'Distributed Systems', 'Algorithms'], reputation: 721, joinedDaysAgo: 230 },
  { id: 'du-5', username: 'mei.lin.chen', displayName: 'Mei-Lin Chen', bio: 'Propulsion & turbomachinery designer obsessed with blade cooling tolerances and clean machining tolerances.', interests: ['Engineering', 'Thermodynamics', 'CAD'], reputation: 392, joinedDaysAgo: 162 },
  { id: 'du-6', username: 'kwame.mensah', displayName: 'Kwame Mensah', bio: 'Internal medicine resident posting ECG patterns, diagnostic reasoning traps, and occasional night-shift coffee stats.', interests: ['Medicine', 'Cardiology', 'Diagnostics'], reputation: 645, joinedDaysAgo: 175 },
  { id: 'du-7', username: 'elena.morozova', displayName: 'Elena Morozova', bio: 'Industrial organization economist studying auction design, network pricing, and why dynamic surge pricing makes everyone mad.', interests: ['Economics', 'Game Theory', 'Policy'], reputation: 418, joinedDaysAgo: 148 },
  { id: 'du-8', username: 'omar.almansoor', displayName: 'Omar Al-Mansoor', bio: 'Product strategist tracking hardware supply chains, margin durability, and founders who ship fewer features better.', interests: ['Business', 'Operations', 'Strategy'], reputation: 295, joinedDaysAgo: 132 },
  { id: 'du-9', username: 'hannah.lindqvist', displayName: 'Hannah Lindqvist', bio: 'Comparative antitrust and technology lawyer. Translating messy court rulings into readable decision matrices.', interests: ['Law', 'Antitrust', 'IP Policy'], reputation: 506, joinedDaysAgo: 201 },
  { id: 'du-10', username: 'diego.salazar', displayName: 'Diego Salazar', bio: 'Historian of early modern astronomy and cartography. Collecting star atlases, marginalia, and dubious Renaissance equations.', interests: ['Humanities', 'History of Science', 'Cartography'], reputation: 342, joinedDaysAgo: 190 },
  { id: 'du-11', username: 'ananya.desai', displayName: 'Ananya Desai', bio: 'ML researcher focused on attention geometry, calibration, and small models that actually fit on a laptop.', interests: ['Computer Science', 'ML Systems', 'Linear Algebra'], reputation: 814, joinedDaysAgo: 224 },
  { id: 'du-12', username: 'lukas.berger', displayName: 'Lukas Berger', bio: 'Astrophysicist working on exoplanet transit photometry. Mostly staring at tiny dips in noisy light curves.', interests: ['Physics', 'Astrophysics', 'Instrumentation'], reputation: 459, joinedDaysAgo: 170 },
  { id: 'du-13', username: 'sara.benali', displayName: 'Sara Benali', bio: 'Structural engineer & timber advocate. Love a good truss diagram and an honest critique of embodied carbon claims.', interests: ['Engineering', 'Structures', 'Timber'], reputation: 378, joinedDaysAgo: 155 },
  { id: 'du-14', username: 'benjamin.okafor', displayName: 'Benjamin Okafor', bio: 'Biomedical imaging specialist capturing marine radiolarians and pushing optical resolution past the diffraction limit.', interests: ['Medicine', 'Microscopy', 'Biology'], reputation: 527, joinedDaysAgo: 168 },
  { id: 'du-15', username: 'chloe.laurent', displayName: 'Chloé Laurent', bio: 'Macroeconomist comparing inflation expectations, fiscal lags, and labor market churn across OECD economies.', interests: ['Economics', 'Macroeconomics', 'Statistics'], reputation: 284, joinedDaysAgo: 112 },
  { id: 'du-16', username: 'rafi.haddad', displayName: 'Rafi Haddad', bio: 'Bayesian statistician and recovering frequentist. Making uncertainty intervals legible before stakeholders misuse point estimates.', interests: ['Mathematics', 'Statistics', 'Decision Theory'], reputation: 689, joinedDaysAgo: 215 },
  { id: 'du-17', username: 'yuna.park', displayName: 'Yuna Park', bio: 'Battery electrochemist mapping solid-state electrolyte degradation. Coffee intake correlates loosely with Nyquist plot sanity.', interests: ['Chemistry', 'Electrochemistry', 'Energy'], reputation: 441, joinedDaysAgo: 140 },
  { id: 'du-18', username: 'martin.novak', displayName: 'Martin Novák', bio: 'Constitutional law fellow writing about algorithmic due process, evidentiary standards, and administrative discretion.', interests: ['Law', 'Constitutional Law', 'Ethics'], reputation: 312, joinedDaysAgo: 125 },
  { id: 'du-19', username: 'zoe.williams', displayName: 'Zoe Williams', bio: 'Classics & epigraphy lecturer decoding trade receipts on broken pottery. Ancient humans complained about shipping too.', interests: ['Humanities', 'Classics', 'Archaeology'], reputation: 263, joinedDaysAgo: 138 },
  { id: 'du-20', username: 'aditya.kulkarni', displayName: 'Aditya Kulkarni', bio: 'Control theory engineer tuning quadrotor observers and lecturing politely against arbitrary PID magic numbers.', interests: ['Engineering', 'Robotics', 'Control Theory'], reputation: 573, joinedDaysAgo: 179 },
  { id: 'du-21', username: 'fiona.mccarthy', displayName: 'Fiona McCarthy', bio: 'Clinical epidemiologist focused on diagnostic bias, trial replication, and readable forest plots.', interests: ['Medicine', 'Epidemiology', 'Biostatistics'], reputation: 495, joinedDaysAgo: 188 },
  { id: 'du-22', username: 'ibrahim.yusuf', displayName: 'Ibrahim Yusuf', bio: 'Number theorist & cryptography tinkerer. Proof sketches, elliptic curve doodles, and occasional bad puns about primes.', interests: ['Mathematics', 'Cryptography', 'Number Theory'], reputation: 604, joinedDaysAgo: 205 },
  { id: 'du-23', username: 'camille.dubois', displayName: 'Camille Dubois', bio: 'Pricing & marketplace analyst dissecting take rates, churn cohorts, and boring B2B businesses that quietly compound.', interests: ['Business', 'Finance', 'Marketplaces'], reputation: 339, joinedDaysAgo: 118 },
  { id: 'du-24', username: 'jonas.holm', displayName: 'Jonas Holm', bio: 'Geophysicist modeling subduction zones and coastal hazard maps. Respect the lithosphere.', interests: ['Physics', 'Geophysics', 'Earth Science'], reputation: 368, joinedDaysAgo: 152 },
  { id: 'du-25', username: 'valeria.gomez', displayName: 'Valeria Gómez', bio: 'Organic synthesis chemist chasing greener catalytic pathways with fewer toxic solvents and cleaner workups.', interests: ['Chemistry', 'Catalysis', 'Green Chem'], reputation: 410, joinedDaysAgo: 133 },
  { id: 'du-26', username: 'tarik.demir', displayName: 'Tarik Demir', bio: 'Compiler engineer who genuinely enjoys reading LLVM IR on rainy Saturdays. Send weird optimization bugs.', interests: ['Computer Science', 'Compilers', 'Rust'], reputation: 548, joinedDaysAgo: 197 },
  { id: 'du-27', username: 'nora.sato', displayName: 'Nora Sato', bio: 'Architectural climatologist charting solar geometry, shading masks, and urban heat island measurements.', interests: ['Engineering', 'Architecture', 'Climate'], reputation: 432, joinedDaysAgo: 160 },
  { id: 'du-28', username: 'samuel.cohen', displayName: 'Samuel Cohen', bio: 'Intellectual property litigator dissecting software copyright boundaries, fair use, and open-source licensing quirks.', interests: ['Law', 'IP Law', 'Open Source'], reputation: 387, joinedDaysAgo: 145 },
  { id: 'du-29', username: 'fatima.zahra', displayName: 'Fatima Zahra', bio: 'Philosophy of science researcher probing replication crises, model realism, and how metaphors shape physics theories.', interests: ['Humanities', 'Philosophy', 'Epistemology'], reputation: 519, joinedDaysAgo: 182 },
  { id: 'du-30', username: 'daniel.ortiz', displayName: 'Daniel Ortiz', bio: 'Behavioral economist running field experiments on default nudges, savings commitment, and attention fatigue.', interests: ['Economics', 'Behavioral Econ', 'Experiments'], reputation: 298, joinedDaysAgo: 109 },
  { id: 'du-31', username: 'grace.huang', displayName: 'Grace Huang', bio: 'Materials scientist characterizing alloys under thermal cycling. Microscopy enthusiast and sourdough skeptic.', interests: ['Chemistry', 'Metallurgy', 'Engineering'], reputation: 356, joinedDaysAgo: 121 },
  { id: 'du-32', username: 'lucas.silva', displayName: 'Lucas Silva', bio: 'Network science grad student mapping citation graphs, power-law myths, and weird community clusters.', interests: ['Mathematics', 'Network Science', 'Data'], reputation: 423, joinedDaysAgo: 136 },
  { id: 'du-33', username: 'mina.kim', displayName: 'Mina Kim', bio: 'Medical illustrator & anatomy educator turning dense physiology textbooks into crisp visual diagrams.', interests: ['Medicine', 'Illustration', 'Anatomy'], reputation: 638, joinedDaysAgo: 212 },
  { id: 'du-34', username: 'oliver.wright', displayName: 'Oliver Wright', bio: 'Venture operations advisor reading annual reports so founders don’t mistake revenue growth for unit economics.', interests: ['Business', 'Accounting', 'Strategy'], reputation: 274, joinedDaysAgo: 99 },
  { id: 'du-35', username: 'leila.karimi', displayName: 'Leila Karimi', bio: 'Quantum information theorist explaining entanglement without resorting to mystical sci-fi clichés.', interests: ['Physics', 'Quantum Info', 'Linear Algebra'], reputation: 702, joinedDaysAgo: 208 },
  { id: 'du-36', username: 'ethan.patel', displayName: 'Ethan Patel', bio: 'Database internals tinkerer obsessed with B-trees, write-ahead logs, and keeping tail latency boring.', interests: ['Computer Science', 'Databases', 'Storage'], reputation: 467, joinedDaysAgo: 174 },
];

export function createNetworkExpansionSeed() {
  const rand = seeded(20261228);

  const users: StoredUser[] = PROFILE_SPECS.map((spec, idx) => ({
    id: spec.id,
    email: `${spec.username}@sample.vistara.local`,
    username: spec.username,
    displayName: spec.displayName,
    bio: spec.bio,
    avatarUrl: `/avatars/av_${idx + 1}.svg`,
    coverUrl: `/covers/cov_${idx + 1}.svg`,
    passwordHash: generateUnusablePasswordHash(),
    role: 'user',
    suspended: false,
    reputation: spec.reputation,
    academicInterests: spec.interests,
    isDemo: true,
    createdAt: daysAgo(spec.joinedDaysAgo),
  }));

  const userIds = users.map((u) => u.id);

  // --- 34 Visual Discoveries (Pins) using all generated photos + SVG diagrams ---
  const pinSpecs: Array<{
    id: string;
    title: string;
    description: string;
    imageUrl: string;
    aspectRatio: StoredPin['aspectRatio'];
    categorySlug: string;
    tags: string[];
    uploaderId: string;
    daysAgo: number;
  }> = [
    { id: 'np-1', title: 'Equilateral Prism Dispersion on Lab Slate', description: 'Collimated white light split cleanly across 420–680nm wavelengths. Shot on a 90mm macro lens with dark cardboard baffles.', imageUrl: '/src/assets/images/sci_optics_lab_1798501262818.jpg', aspectRatio: '3/4', categorySlug: 'physics', tags: ['optics', 'prism', 'spectrum', 'lab-photo'], uploaderId: 'du-1', daysAgo: 1 },
    { id: 'np-2', title: 'Copper Sulfate & Quartz Lattice Specimens', description: 'Slow evaporation growth over 19 days at 21°C yielded crisp triclinic facets alongside clear hexagonal quartz.', imageUrl: '/src/assets/images/sci_chemistry_crystal_1798501263228.jpg', aspectRatio: '4/3', categorySlug: 'chemistry', tags: ['crystals', 'inorganic', 'triclinic', 'growth'], uploaderId: 'du-3', daysAgo: 2 },
    { id: 'np-3', title: 'Titanium Micro-Turbine Rotor & Vernier Check', description: 'Five-axis milled impeller blade clearance check after stress-relief annealing. Zero tip burr detected under 10x loupe.', imageUrl: '/src/assets/images/sci_engineering_turbine_1798501263693.jpg', aspectRatio: '4/3', categorySlug: 'engineering', tags: ['turbine', 'titanium', 'machining', 'tolerances'], uploaderId: 'du-5', daysAgo: 2 },
    { id: 'np-4', title: 'Radiolarian Silica Shell — Darkfield Microscopy', description: 'Differential interference micrograph revealing radial symmetry in a deep-ocean radiolarian skeleton.', imageUrl: '/src/assets/images/sci_biology_microscopy_1798501264027.jpg', aspectRatio: '1/1', categorySlug: 'medicine', tags: ['microscopy', 'biology', 'darkfield', 'symmetry'], uploaderId: 'du-14', daysAgo: 3 },
    { id: 'np-5', title: 'High-Altitude Observatory Dome at Astronomical Dusk', description: 'Slit opening during thermal equalization two hours before exoplanet transit calibration begins.', imageUrl: '/src/assets/images/sci_astronomy_observatory_1798501263575.jpg', aspectRatio: '16/9', categorySlug: 'physics', tags: ['astronomy', 'observatory', 'dusk', 'fieldwork'], uploaderId: 'du-12', daysAgo: 3 },
    { id: 'np-6', title: 'Research Desk — Compass Proofs & Marginalia', description: 'Sunday afternoon setup working through geometric duality constructions by hand before typing a single line of LaTeX.', imageUrl: '/src/assets/images/sci_research_desk_1798501264380.jpg', aspectRatio: '3/4', categorySlug: 'humanities', tags: ['desk', 'geometry', 'notebooks', 'workflow'], uploaderId: 'du-10', daysAgo: 4 },
    { id: 'np-7', title: 'Fourier Square-Wave Partial Sums (N = 1, 3, 5, 9)', description: 'Harmonic decomposition visual showing how odd sine multiples converge onto a sharp square edge while Gibbs overshoot lingers.', imageUrl: '/artwork/diag_fourier.svg', aspectRatio: '4/3', categorySlug: 'mathematics', tags: ['fourier', 'harmonics', 'gibbs', 'diagram'], uploaderId: 'du-2', daysAgo: 4 },
    { id: 'np-8', title: 'Double-Slit Wavefront Interference Plate', description: 'Path-length difference δ = d sin(θ) producing bright constructive fringes and dark destructive nodes.', imageUrl: '/artwork/diag_doubleslit.svg', aspectRatio: '4/3', categorySlug: 'physics', tags: ['quantum', 'interference', 'diffraction', 'optics'], uploaderId: 'du-35', daysAgo: 5 },
    { id: 'np-9', title: 'Carnot Ideal Cycle — P-V State Diagram', description: 'Isothermal expansion, adiabatic expansion, isothermal compression, and adiabatic reset bounding maximum reversible efficiency.', imageUrl: '/artwork/diag_carnot.svg', aspectRatio: '4/3', categorySlug: 'engineering', tags: ['thermodynamics', 'carnot', 'efficiency', 'pv-diagram'], uploaderId: 'du-5', daysAgo: 5 },
    { id: 'np-10', title: 'Asymptotic Complexity Growth Comparison', description: 'Side-by-side scaling curves separating O(log n) binary search from O(n² ) traps once n crosses a few thousand items.', imageUrl: '/artwork/diag_complexity.svg', aspectRatio: '4/3', categorySlug: 'computer-science', tags: ['algorithms', 'big-o', 'scaling', 'cs'], uploaderId: 'du-4', daysAgo: 6 },
    { id: 'np-11', title: 'Bayesian Updating: Prior × Likelihood → Posterior', description: 'How modest new evidence tilts a broad prior into a sharper posterior — and why base rates refuse to disappear.', imageUrl: '/artwork/diag_bayes.svg', aspectRatio: '4/3', categorySlug: 'mathematics', tags: ['bayes', 'probability', 'statistics', 'inference'], uploaderId: 'du-16', daysAgo: 6 },
    { id: 'np-12', title: 'Scaled Dot-Product Self-Attention Flow', description: 'Visual trace of Query–Key similarity weighting Value vectors before residual projection inside a transformer block.', imageUrl: '/artwork/diag_attention.svg', aspectRatio: '4/3', categorySlug: 'computer-science', tags: ['transformers', 'attention', 'ml', 'architecture'], uploaderId: 'du-11', daysAgo: 7 },
    { id: 'np-13', title: 'Market Equilibrium & Deadweight Loss Shift', description: 'Illustrating how an inelastic supply curve pushes most of a unit tax burden onto sellers while shrinking total surplus.', imageUrl: '/artwork/diag_supply_demand.svg', aspectRatio: '4/3', categorySlug: 'economics', tags: ['microeconomics', 'equilibrium', 'tax', 'elasticity'], uploaderId: 'du-7', daysAgo: 7 },
    { id: 'np-14', title: 'Sinus Rhythm ECG Interval Reference', description: 'Teaching plate mapping P-wave atrial depolarization, QRS ventricular complex, and T-wave repolarization windows.', imageUrl: '/artwork/diag_ecg.svg', aspectRatio: '16/9', categorySlug: 'medicine', tags: ['cardiology', 'ecg', 'physiology', 'clinical'], uploaderId: 'du-6', daysAgo: 8 },
    { id: 'np-15', title: 'Molecular Orbital Splitting — Bonding vs. Antibonding', description: 'Energy-level overlap diagram contrasting constructive σ stabilization against destructive σ* nodal planes.', imageUrl: '/artwork/diag_orbital.svg', aspectRatio: '3/4', categorySlug: 'chemistry', tags: ['orbitals', 'bonding', 'quantum-chem', 'diagram'], uploaderId: 'du-25', daysAgo: 8 },
    { id: 'np-16', title: 'Iterated Prisoner’s Dilemma Payoff Matrix', description: 'Why single-shot Nash equilibrium pushes rational players to defect — yet repeated games flip the strategy space.', imageUrl: '/artwork/diag_prisoner.svg', aspectRatio: '1/1', categorySlug: 'economics', tags: ['game-theory', 'nash', 'cooperation', 'matrix'], uploaderId: 'du-30', daysAgo: 9 },
    { id: 'np-17', title: 'Fibonacci Golden Spiral & Square Tiling', description: 'Recursive subdivision ratios converging smoothly toward φ ≈ 1.618 across integer square tiles.', imageUrl: '/artwork/diag_fibonacci.svg', aspectRatio: '4/3', categorySlug: 'mathematics', tags: ['fibonacci', 'geometry', 'ratios', 'tiling'], uploaderId: 'du-22', daysAgo: 9 },
    { id: 'np-18', title: 'Power-Law vs. Exponential Tail Decay', description: 'Why log-log plots catch heavy-tailed risk distributions that standard Gaussian bell curves quietly hide.', imageUrl: '/artwork/diag_powerlaw.svg', aspectRatio: '4/3', categorySlug: 'business', tags: ['statistics', 'risk', 'power-law', 'finance'], uploaderId: 'du-34', daysAgo: 10 },
    { id: 'np-19', title: 'Oceanic Subduction Zone Cross-Section', description: 'Plate descent angle, trench geometry, and dehydration-driven magma generation beneath volcanic arcs.', imageUrl: '/artwork/diag_subduction.svg', aspectRatio: '4/3', categorySlug: 'physics', tags: ['geophysics', 'tectonics', 'earth', 'section'], uploaderId: 'du-24', daysAgo: 10 },
    { id: 'np-20', title: 'Annual Solar Altitude & Azimuth Path', description: 'Equinox and solstice sun arcs plotted at 45°N latitude for calibrating exterior louver overhang depth.', imageUrl: '/artwork/diag_sunpath.svg', aspectRatio: '1/1', categorySlug: 'engineering', tags: ['solar', 'climatology', 'passive-design', 'diagram'], uploaderId: 'du-27', daysAgo: 11 },
    { id: 'np-21', title: 'Scale-Free Citation Cluster Graph', description: 'Community modularity highlighting interdisciplinary bridge papers connecting physics, ML, and statistical inference.', imageUrl: '/artwork/diag_network_graph.svg', aspectRatio: '4/3', categorySlug: 'computer-science', tags: ['networks', 'citations', 'graphs', 'clustering'], uploaderId: 'du-32', daysAgo: 11 },
    { id: 'np-22', title: 'Legal Precedent & Burden-of-Proof Matrix', description: 'Mapping evidentiary thresholds against remedies across civil contract disputes, administrative review, and criminal trials.', imageUrl: '/artwork/diag_legal_matrix.svg', aspectRatio: '4/3', categorySlug: 'law', tags: ['jurisprudence', 'evidence', 'framework', 'law'], uploaderId: 'du-9', daysAgo: 12 },
    { id: 'np-23', title: 'Thermal Daylight Courtyard Section Study', description: 'Checking afternoon shade angles against winter low-angle glare in a compact urban infill block.', imageUrl: '/src/assets/images/vistara_architecture_1798499166330.jpg', aspectRatio: '3/4', categorySlug: 'engineering', tags: ['daylight', 'thermal', 'urbanism', 'concrete'], uploaderId: 'du-27', daysAgo: 13 },
    { id: 'np-24', title: 'Anatomical Drape & Tensile Grain Line Notes', description: 'Studying bias stretch behavior on heavyweight woven fabrics for protective ergonomic wear.', imageUrl: '/src/assets/images/vistara_fashion_1798499167784.jpg', aspectRatio: '2/3', categorySlug: 'humanities', tags: ['textiles', 'craft', 'ergonomics', 'history'], uploaderId: 'du-19', daysAgo: 14 },
    { id: 'np-25', title: 'Alpine Stratigraphy & Valley Fog Inversion', description: 'Cold dense air trapped beneath warmer ridge winds — classic morning temperature inversion photographed above Cortina.', imageUrl: '/src/assets/images/vistara_nature_1798499168463.jpg', aspectRatio: '3/4', categorySlug: 'physics', tags: ['meteorology', 'inversion', 'alpine', 'fieldwork'], uploaderId: 'du-24', daysAgo: 15 },
    { id: 'np-26', title: 'Aerodynamic Coachwork Flow Reference', description: 'Mid-century low-drag roofline proportions before computational fluid dynamics reshaped rear deck geometry.', imageUrl: '/src/assets/images/vistara_automobile_1798499169245.jpg', aspectRatio: '16/9', categorySlug: 'engineering', tags: ['aerodynamics', 'drag', 'industrial', 'cars'], uploaderId: 'du-20', daysAgo: 16 },
    { id: 'np-27', title: 'Acoustic Standing-Wave Harmonic Plot', description: 'Radial eigenmode contours used to benchmark circular membrane resonance in small acoustic chambers.', imageUrl: '/artwork/plate_tech_type.svg', aspectRatio: '1/1', categorySlug: 'physics', tags: ['acoustics', 'eigenmodes', 'waves', 'sound'], uploaderId: 'du-1', daysAgo: 17 },
    { id: 'np-28', title: 'Editorial Unit Economics & Grid Balance', description: 'Template layout separating gross margin commentary from cohort retention footnotes without visual noise.', imageUrl: '/artwork/plate_business.svg', aspectRatio: '4/3', categorySlug: 'business', tags: ['unit-economics', 'grid', 'reporting', 'design'], uploaderId: 'du-23', daysAgo: 18 },
    { id: 'np-29', title: 'Botanical Phyllotaxis Reference Sheet', description: 'Symmetrical frond vein spacing documented as a real-world packing optimization specimen.', imageUrl: '/artwork/plate_nature_botanical.svg', aspectRatio: '2/3', categorySlug: 'mathematics', tags: ['phyllotaxis', 'packing', 'biology', 'print'], uploaderId: 'du-33', daysAgo: 19 },
    { id: 'np-30', title: 'Optical Iris Geometry — Prime Lens Plate', description: 'Aperture leaf overlap curve controlling bokeh shape and spherical aberration cutoff.', imageUrl: '/artwork/plate_photography.svg', aspectRatio: '3/4', categorySlug: 'physics', tags: ['optics', 'aperture', 'lenses', 'plate'], uploaderId: 'du-12', daysAgo: 20 },
    { id: 'np-31', title: 'Topographic Ridge Transect & Elevation Bands', description: 'Contour spacing reference used for field sampling intervals and runoff velocity estimates.', imageUrl: '/artwork/plate_travel.svg', aspectRatio: '3/4', categorySlug: 'humanities', tags: ['cartography', 'contours', 'archive', 'maps'], uploaderId: 'du-10', daysAgo: 21 },
    { id: 'np-32', title: 'Rotary Encoder Human-Factors Spec Sheet', description: 'Detent torque ratios and angular label spacing for no-look tactile hardware interfaces.', imageUrl: '/artwork/plate_technology.svg', aspectRatio: '4/3', categorySlug: 'computer-science', tags: ['hci', 'hardware', 'ergonomics', 'spec'], uploaderId: 'du-26', daysAgo: 22 },
  ];

  const pins: StoredPin[] = pinSpecs.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description,
    imageUrl: p.imageUrl,
    aspectRatio: p.aspectRatio,
    categorySlug: p.categorySlug,
    tags: p.tags,
    visibility: 'public',
    uploaderId: p.uploaderId,
    isDemo: true,
    createdAt: daysAgo(p.daysAgo),
    updatedAt: daysAgo(p.daysAgo),
  }));

  // --- 36 Thoughts + 26 Nested Threaded Replies ---
  const thoughtSpecs: StoredThought[] = [
    {
      id: 'nth-1', authorId: 'du-1', categorySlug: 'physics', topics: ['optics', 'interferometry', 'lab-life'],
      body: 'Spent 4 hours chasing a 2-micron vibration in our Michelson setup. Turns out the building’s elevator shaft wins every single time before 6 PM. Physics is mostly humility plus brass shims.',
      images: [{ url: '/src/assets/images/sci_optics_lab_1798501262818.jpg', alt: 'Glass prism dispersion on a lab bench' }],
      mathExpression: 'Δx = (m · λ) / 2   |   λ = 632.8 nm',
      viewsCount: 2410, createdAt: hoursAgo(2), updatedAt: hoursAgo(2), isDemo: true,
    },
    {
      id: 'nth-2', authorId: 'du-4', categorySlug: 'computer-science', topics: ['distributed-systems', 'databases', 'latency'],
      body: 'Unpopular opinion: 80% of teams reaching for microservices would get 10× lower tail latency and half the on-call pages by putting a single boring Postgres read-replica and a sensible index in front of their monolith.',
      images: [],
      codeSnippet: { language: 'sql', code: `CREATE INDEX CONCURRENTLY idx_events_tenant_ts\n  ON events (tenant_id, created_at DESC)\n  WHERE archived = false;` },
      viewsCount: 3890, createdAt: hoursAgo(4), updatedAt: hoursAgo(4), isDemo: true,
    },
    {
      id: 'nth-3', authorId: 'du-16', categorySlug: 'mathematics', topics: ['bayesian-stats', 'probability', 'science'],
      body: 'Whenever someone presents a single p-value without the prior plausibility or effect size, I mentally replace the slide with a coin flip labeled "maybe."',
      images: [{ url: '/artwork/diag_bayes.svg', alt: 'Bayesian updating prior likelihood posterior curves' }],
      mathExpression: 'P(H|E) = P(E|H) · P(H) / P(E)',
      viewsCount: 1920, createdAt: hoursAgo(5), updatedAt: hoursAgo(5), isDemo: true,
    },
    {
      id: 'nth-4', authorId: 'du-7', categorySlug: 'economics', topics: ['market-design', 'pricing', 'policy'],
      body: 'Surge pricing is mathematically great at clearing short-run queues and politically catastrophic at explaining itself. If you want public acceptance, show the driver payout split alongside the multiplier.',
      images: [{ url: '/artwork/diag_supply_demand.svg', alt: 'Supply demand curve showing tax and equilibrium shift' }],
      viewsCount: 1640, createdAt: hoursAgo(7), updatedAt: hoursAgo(7), isDemo: true,
    },
    {
      id: 'nth-5', authorId: 'du-6', categorySlug: 'medicine', topics: ['cardiology', 'diagnostics', 'medical-ed'],
      body: 'Classic clinical trap: students obsess over rare ST-segment morphology while missing a subtle PR prolongation or baseline wander from a loose lead. Check the boring fundamentals first every single time.',
      images: [{ url: '/artwork/diag_ecg.svg', alt: 'Annotated sinus rhythm ECG waveform' }],
      viewsCount: 1475, createdAt: hoursAgo(9), updatedAt: hoursAgo(9), isDemo: true,
    },
    {
      id: 'nth-6', authorId: 'du-9', categorySlug: 'law', topics: ['antitrust', 'ip-policy', 'tech-law'],
      body: 'Quick poll for the law + CS crowd: when evaluating open-weight AI training datasets, which legal doctrine should anchor the primary test?',
      images: [],
      poll: {
        question: 'Primary legal anchor for dataset scraping disputes?',
        options: [
          { id: 'opt-1', text: 'Transformative fair use' },
          { id: 'opt-2', text: 'Opt-out statutory license' },
          { id: 'opt-3', text: 'Contract / ToS preemption' },
          { id: 'opt-4', text: 'New sui generis regime' },
        ],
        expiresAt: daysAhead(4),
      },
      viewsCount: 1830, createdAt: hoursAgo(10), updatedAt: hoursAgo(10), isDemo: true,
    },
    {
      id: 'nth-7', authorId: 'du-11', categorySlug: 'computer-science', topics: ['transformers', 'ml-systems', 'linear-algebra'],
      body: 'Reminder that attention isn’t magic memory — it’s a soft content-addressable lookup scaled by 1/√d_k so softmax gradients don’t collapse into spikes before step 1,000.',
      images: [{ url: '/artwork/diag_attention.svg', alt: 'Scaled dot-product self-attention diagram' }],
      mathExpression: 'Attn(Q,K,V) = softmax(Q Kᵀ / √d_k) V',
      viewsCount: 2890, createdAt: hoursAgo(12), updatedAt: hoursAgo(12), isDemo: true,
    },
    {
      id: 'nth-8', authorId: 'du-3', categorySlug: 'chemistry', topics: ['crystallography', 'materials', 'lab-life'],
      body: 'Day 19 of letting a saturated copper sulfate beaker cool slowly behind a foam shield. No stirrer, no rushing. Chemistry occasionally rewards patience more than expensive equipment.',
      images: [{ url: '/src/assets/images/sci_chemistry_crystal_1798501263228.jpg', alt: 'Blue copper sulfate and clear quartz crystals' }],
      viewsCount: 1340, createdAt: hoursAgo(14), updatedAt: hoursAgo(14), isDemo: true,
    },
    {
      id: 'nth-9', authorId: 'du-2', categorySlug: 'mathematics', topics: ['fourier', 'signal-processing', 'intuition'],
      body: 'I still remember the day Fourier series clicked: a harsh square wave isn’t broken — it’s just an orchestra of smooth sine waves agreeing violently at the corners.',
      images: [{ url: '/artwork/diag_fourier.svg', alt: 'Fourier partial sums converging to a square wave' }],
      mathExpression: 'f(x) = (4/π) Σ_{k=1,3,5...} sin(k x) / k',
      viewsCount: 2150, createdAt: hoursAgo(16), updatedAt: hoursAgo(16), isDemo: true,
    },
    {
      id: 'nth-10', authorId: 'du-10', categorySlug: 'humanities', topics: ['history-of-science', 'archives', 'astronomy'],
      body: 'Reading 17th-century observatory logs is weirdly comforting. Every astronomer complained about cloudy skies, funding delays, and colleagues who wouldn’t share their calibration tables.',
      images: [],
      viewsCount: 980, createdAt: hoursAgo(18), updatedAt: hoursAgo(18), isDemo: true,
    },
    {
      id: 'nth-11', authorId: 'du-5', categorySlug: 'engineering', topics: ['thermodynamics', 'machining', 'turbomachinery'],
      body: 'People love quoting Carnot efficiency like it’s a design target. In the real world, blade creep temperature and bearing friction eat half your pretty blackboard equation before lunch.',
      images: [{ url: '/artwork/diag_carnot.svg', alt: 'Carnot P-V thermodynamic cycle diagram' }],
      mathExpression: 'η_Carnot = 1 - T_c / T_h',
      viewsCount: 1120, createdAt: hoursAgo(20), updatedAt: hoursAgo(20), isDemo: true,
    },
    {
      id: 'nth-12', authorId: 'du-19', categorySlug: 'humanities', topics: ['classics', 'archaeology', 'trade'],
      body: 'Translated a 2nd-century CE ostrakon receipt today. It is literally a merchant arguing that three amphorae arrived cracked and refusing to pay full harbor tax. Human civilization is remarkably consistent.',
      images: [],
      viewsCount: 1765, createdAt: hoursAgo(22), updatedAt: hoursAgo(22), isDemo: true,
    },
    {
      id: 'nth-13', authorId: 'du-35', categorySlug: 'physics', topics: ['quantum', 'misconceptions', 'science-comm'],
      body: 'Please stop telling students that "observation requires human consciousness" in the double-slit experiment. Any physical interaction that leaks which-path information decoheres the phase. No eyeballs needed.',
      images: [{ url: '/artwork/diag_doubleslit.svg', alt: 'Double slit interference pattern schematic' }],
      viewsCount: 3420, createdAt: hoursAgo(25), updatedAt: hoursAgo(25), isDemo: true,
    },
    {
      id: 'nth-14', authorId: 'du-23', categorySlug: 'business', topics: ['unit-economics', 'saas', 'marketplaces'],
      body: 'Hot take from reading 40 annual filings this quarter: "platform network effects" is the single most overused excuse for structurally mediocre gross margins.',
      images: [],
      viewsCount: 1290, createdAt: hoursAgo(28), updatedAt: hoursAgo(28), isDemo: true,
    },
    {
      id: 'nth-15', authorId: 'du-20', categorySlug: 'engineering', topics: ['control-theory', 'robotics', 'pid'],
      body: 'If you tune your derivative gain with pure intuition and zero low-pass filtering, congrats — you just built an expensive white-noise amplifier.',
      images: [],
      codeSnippet: { language: 'python', code: `def filtered_d(err, prev_err, prev_d, dt, tau=0.04):\n    raw = (err - prev_err) / max(dt, 1e-6)\n    alpha = dt / (tau + dt)\n    return prev_d + alpha * (raw - prev_d)` },
      viewsCount: 1085, createdAt: hoursAgo(31), updatedAt: hoursAgo(31), isDemo: true,
    },
    {
      id: 'nth-16', authorId: 'du-29', categorySlug: 'humanities', topics: ['epistemology', 'philosophy', 'science'],
      body: 'All models are wrong, sure — the sharper philosophical question is *which kind of error* stays invisible inside the model’s own coordinate system.',
      images: [],
      quotedThoughtId: 'nth-3',
      viewsCount: 940, createdAt: hoursAgo(34), updatedAt: hoursAgo(34), isDemo: true,
    },
    {
      id: 'nth-17', authorId: 'du-17', categorySlug: 'chemistry', topics: ['batteries', 'electrochemistry', 'energy'],
      body: 'Quick reality check on every viral "1,000-mile solid-state battery" headline: ask for cycle life at 25°C under 3C fast charge *without* 10 MPa of external stack pressure.',
      images: [],
      viewsCount: 2215, createdAt: hoursAgo(38), updatedAt: hoursAgo(38), isDemo: true,
    },
    {
      id: 'nth-18', authorId: 'du-22', categorySlug: 'mathematics', topics: ['cryptography', 'number-theory', 'primes'],
      body: 'There is something deeply absurd about global banking security quietly relying on the fact that multiplying two huge primes is instant while reversing the process feels like climbing Everest barefoot.',
      images: [],
      mathExpression: 'N = p · q   |   c ≡ mᵉ (mod N)',
      viewsCount: 1650, createdAt: hoursAgo(42), updatedAt: hoursAgo(42), isDemo: true,
    },
    {
      id: 'nth-19', authorId: 'du-21', categorySlug: 'medicine', topics: ['epidemiology', 'replication', 'statistics'],
      body: 'Before celebrating a dramatic relative risk reduction in a medical press release, check the absolute risk difference and Number Needed to Treat. A "50% drop" from 0.2% to 0.1% hits very differently.',
      images: [],
      viewsCount: 1980, createdAt: hoursAgo(46), updatedAt: hoursAgo(46), isDemo: true,
    },
    {
      id: 'nth-20', authorId: 'du-26', categorySlug: 'computer-science', topics: ['compilers', 'performance', 'systems'],
      body: 'Profiled a "slow" parser for two hours before realizing 71% of runtime went to formatting debug strings that nobody ever printed in production. Measure before heroically rewriting in assembly.',
      images: [],
      viewsCount: 1410, createdAt: hoursAgo(50), updatedAt: hoursAgo(50), isDemo: true,
    },
    {
      id: 'nth-21', authorId: 'du-30', categorySlug: 'economics', topics: ['game-theory', 'behavioral-econ', 'cooperation'],
      body: 'Students are always stunned when Tit-for-Tat with a tiny bit of forgiveness beats aggressive defection strategies in iterated tournaments. Being harsh forever loses to accidental noise.',
      images: [{ url: '/artwork/diag_prisoner.svg', alt: 'Prisoners dilemma payoff matrix' }],
      viewsCount: 1180, createdAt: hoursAgo(55), updatedAt: hoursAgo(55), isDemo: true,
    },
    {
      id: 'nth-22', authorId: 'du-12', categorySlug: 'physics', topics: ['astronomy', 'exoplanets', 'fieldwork'],
      body: 'Catching a clean ingress curve right before dawn makes every freezing 3 AM dome check worth it. Tonight’s sky transparency is unreal.',
      images: [{ url: '/src/assets/images/sci_astronomy_observatory_1798501263575.jpg', alt: 'Astronomical observatory dome under twilight sky' }],
      viewsCount: 1520, createdAt: hoursAgo(60), updatedAt: hoursAgo(60), isDemo: true,
    },
    {
      id: 'nth-23', authorId: 'du-18', categorySlug: 'law', topics: ['constitutional-law', 'governance', 'ai-policy'],
      body: 'Administrative agencies can automate triage, fine — but the citizen still needs an intelligible statement of reasons that a human judge can actually test on review.',
      images: [{ url: '/artwork/diag_legal_matrix.svg', alt: 'Evidentiary burden and precedent matrix' }],
      viewsCount: 890, createdAt: hoursAgo(64), updatedAt: hoursAgo(64), isDemo: true,
    },
    {
      id: 'nth-24', authorId: 'du-32', categorySlug: 'mathematics', topics: ['network-science', 'power-law', 'citations'],
      body: 'Half the graphs labeled "power-law" in pop-science decks are actually log-normal distributions if you bother running a proper Clauset-Shalizi-Newman goodness-of-fit test.',
      images: [{ url: '/artwork/diag_powerlaw.svg', alt: 'Power-law versus exponential decay plot' }],
      viewsCount: 1310, createdAt: hoursAgo(70), updatedAt: hoursAgo(70), isDemo: true,
    },
    {
      id: 'nth-25', authorId: 'du-14', categorySlug: 'medicine', topics: ['microscopy', 'biology', 'imaging'],
      body: 'Radiolarian silica geometry still looks more futuristic than half the generative 3D renders on my feed.',
      images: [{ url: '/src/assets/images/sci_biology_microscopy_1798501264027.jpg', alt: 'Biomedical darkfield microscopy of radiolarian structure' }],
      viewsCount: 2040, createdAt: hoursAgo(76), updatedAt: hoursAgo(76), isDemo: true,
    },
    {
      id: 'nth-26', authorId: 'du-27', categorySlug: 'engineering', topics: ['solar-design', 'climate', 'architecture'],
      body: 'Deep south overhangs + operable west louvers solve 70% of summer cooling discomfort without adding a single watt of sensor-laden glass.',
      images: [{ url: '/artwork/diag_sunpath.svg', alt: 'Equinox and solstice sun path diagram' }],
      viewsCount: 870, createdAt: hoursAgo(82), updatedAt: hoursAgo(82), isDemo: true,
    },
    {
      id: 'nth-27', authorId: 'du-25', categorySlug: 'chemistry', topics: ['orbitals', 'organic-chem', 'teaching'],
      body: 'Teaching tip: stop waving hands at hybridization before students visualize a single antibonding node. Once the nodal plane makes sense, bond order math becomes effortless.',
      images: [{ url: '/artwork/diag_orbital.svg', alt: 'Molecular orbital energy splitting diagram' }],
      viewsCount: 1125, createdAt: hoursAgo(90), updatedAt: hoursAgo(90), isDemo: true,
    },
    {
      id: 'nth-28', authorId: 'du-15', categorySlug: 'economics', topics: ['macroeconomics', 'inflation', 'policy'],
      body: 'Which forecasting tool do you trust *least* during structural supply shocks?',
      images: [],
      poll: {
        question: 'Least reliable macro indicator during a supply shock?',
        options: [
          { id: 'opt-1', text: 'Headline CPI YoY' },
          { id: 'opt-2', text: 'Survey expectations' },
          { id: 'opt-3', text: 'Phillips curve slope' },
          { id: 'opt-4', text: 'Consumer confidence' },
        ],
        expiresAt: daysAhead(6),
      },
      viewsCount: 740, createdAt: hoursAgo(96), updatedAt: hoursAgo(96), isDemo: true,
    },
    {
      id: 'nth-29', authorId: 'du-36', categorySlug: 'computer-science', topics: ['storage', 'databases', 'algorithms'],
      body: 'Friendly reminder that an unlogged cache is just a latency time bomb waiting for your busiest Tuesday.',
      images: [{ url: '/artwork/diag_complexity.svg', alt: 'Algorithmic growth curves plot' }],
      viewsCount: 950, createdAt: hoursAgo(102), updatedAt: hoursAgo(102), isDemo: true,
    },
    {
      id: 'nth-30', authorId: 'du-24', categorySlug: 'physics', topics: ['geophysics', 'tectonics', 'hazards'],
      body: 'Volcanic arcs don’t form because dry rock magically melts under friction — they form largely because water squeezed off the sinking slab lowers the mantle solidus temperature.',
      images: [{ url: '/artwork/diag_subduction.svg', alt: 'Subduction zone geophysical cross-section' }],
      viewsCount: 1190, createdAt: hoursAgo(110), updatedAt: hoursAgo(110), isDemo: true,
    },
    {
      id: 'nth-31', authorId: 'du-33', categorySlug: 'medicine', topics: ['illustration', 'visual-learning', 'anatomy'],
      body: 'When simplifying a diagram for students, every decorative arrow you delete buys you three seconds of actual cognitive attention.',
      images: [],
      viewsCount: 1030, createdAt: hoursAgo(118), updatedAt: hoursAgo(118), isDemo: true,
    },
    {
      id: 'nth-32', authorId: 'du-28', categorySlug: 'law', topics: ['open-source', 'ip-law', 'licensing'],
      body: 'Read the license file before shipping a dependency. Seriously, "it was on GitHub" is not an affirmative defense.',
      images: [],
      viewsCount: 1580, createdAt: hoursAgo(124), updatedAt: hoursAgo(124), isDemo: true,
    },
    {
      id: 'nth-33', authorId: 'du-31', categorySlug: 'engineering', topics: ['materials', 'metallurgy', 'manufacturing'],
      body: 'Thermal cycling cracks rarely show up in the pretty CAD render; they hide right next to the weld heat-affected zone where nobody budgeted an inspection pass.',
      images: [{ url: '/src/assets/images/sci_engineering_turbine_1798501263693.jpg', alt: 'Machined titanium micro-turbine with caliper' }],
      viewsCount: 820, createdAt: hoursAgo(132), updatedAt: hoursAgo(132), isDemo: true,
    },
    {
      id: 'nth-34', authorId: 'du-8', categorySlug: 'business', topics: ['operations', 'supply-chain', 'strategy'],
      body: 'Every founder wants a visionary moat; the unsexy winners just have 98.4% on-time fulfillment and zero surprise customs fees.',
      images: [],
      viewsCount: 695, createdAt: hoursAgo(140), updatedAt: hoursAgo(140), isDemo: true,
    },
    {
      id: 'nth-35', authorId: 'du-13', categorySlug: 'engineering', topics: ['structures', 'timber', 'sustainability'],
      body: 'Mass timber beats concrete on embodied carbon in plenty of mid-rise frames, *if* you actually check end-of-life disassembly and acoustic floor topping mass.',
      images: [],
      viewsCount: 770, createdAt: hoursAgo(148), updatedAt: hoursAgo(148), isDemo: true,
    },
    {
      id: 'nth-36', authorId: 'du-34', categorySlug: 'business', topics: ['accounting', 'finance', 'unit-economics'],
      body: 'Adjusted EBITDA minus stock comp, hosting anomalies, and "one-time" legal settlements every single quarter is just optimism in tabular form.',
      images: [],
      viewsCount: 1840, createdAt: hoursAgo(156), updatedAt: hoursAgo(156), isDemo: true,
    },
    // --- Threaded replies (natural discussion + occasional disagreement) ---
    { id: 'nth-1-r1', authorId: 'du-12', categorySlug: 'physics', topics: ['optics', 'lab-life'], body: 'Try pneumatic isolators filled to 3 bar — didn’t save us from the freight elevator completely, but at least the garbage truck stopped ruining calibration.', images: [], parentThoughtId: 'nth-1', rootThoughtId: 'nth-1', viewsCount: 410, createdAt: hoursAgo(1.5), updatedAt: hoursAgo(1.5), isDemo: true },
    { id: 'nth-1-r2', authorId: 'du-1', categorySlug: 'physics', topics: ['optics', 'lab-life'], body: 'Good tip! We also moved the reference arm 6cm shorter to cut thermal drift from the hallway AC.', images: [], parentThoughtId: 'nth-1-r1', rootThoughtId: 'nth-1', viewsCount: 280, createdAt: hoursAgo(1.1), updatedAt: hoursAgo(1.1), isDemo: true },
    { id: 'nth-2-r1', authorId: 'du-36', categorySlug: 'computer-science', topics: ['databases', 'architecture'], body: 'Mostly agree, with one exception: isolating a flaky billing or ML inference worker stops its memory spikes from taking down auth.', images: [], parentThoughtId: 'nth-2', rootThoughtId: 'nth-2', viewsCount: 520, createdAt: hoursAgo(3.2), updatedAt: hoursAgo(3.2), isDemo: true },
    { id: 'nth-2-r2', authorId: 'du-4', categorySlug: 'computer-science', topics: ['distributed-systems'], body: 'Fair — separate failure domain for heavy workers is totally reasonable. My gripe is 12 REST hops just to render a user profile.', images: [], parentThoughtId: 'nth-2-r1', rootThoughtId: 'nth-2', viewsCount: 390, createdAt: hoursAgo(2.8), updatedAt: hoursAgo(2.8), isDemo: true },
    { id: 'nth-3-r1', authorId: 'du-21', categorySlug: 'medicine', topics: ['statistics', 'replication'], body: 'Counterpoint: Bayesian priors are only honest when scientists agree on how they chose them. Bad priors can dress up bias just as easily as p-hacking.', images: [], parentThoughtId: 'nth-3', rootThoughtId: 'nth-3', viewsCount: 345, createdAt: hoursAgo(4.2), updatedAt: hoursAgo(4.2), isDemo: true },
    { id: 'nth-3-r2', authorId: 'du-16', categorySlug: 'mathematics', topics: ['bayesian-stats'], body: 'Completely fair! Sensitivity checks across weakly informative priors should be mandatory instead of hiding a single subjective prior.', images: [], parentThoughtId: 'nth-3-r1', rootThoughtId: 'nth-3', viewsCount: 230, createdAt: hoursAgo(3.6), updatedAt: hoursAgo(3.6), isDemo: true },
    { id: 'nth-4-r1', authorId: 'du-30', categorySlug: 'economics', topics: ['behavioral-econ', 'pricing'], body: 'Transparency helps, though fairness heuristics kick in fast when consumers perceive an emergency. Capping multipliers slightly still leaves 90% of supply elasticity.', images: [], parentThoughtId: 'nth-4', rootThoughtId: 'nth-4', viewsCount: 215, createdAt: hoursAgo(6), updatedAt: hoursAgo(6), isDemo: true },
    { id: 'nth-7-r1', authorId: 'du-2', categorySlug: 'mathematics', topics: ['linear-algebra', 'ml-systems'], body: 'That √d_k scaling derivation assuming unit variance inputs is one of the cleanest 3-line proofs in modern CS papers.', images: [], parentThoughtId: 'nth-7', rootThoughtId: 'nth-7', viewsCount: 310, createdAt: hoursAgo(10.5), updatedAt: hoursAgo(10.5), isDemo: true },
    { id: 'nth-13-r1', authorId: 'du-29', categorySlug: 'humanities', topics: ['philosophy', 'quantum'], body: 'Thank you for saying this plainly. Half the confusion comes from borrowing everyday words like "observer" for coupling Hamiltonians.', images: [], parentThoughtId: 'nth-13', rootThoughtId: 'nth-13', viewsCount: 440, createdAt: hoursAgo(23), updatedAt: hoursAgo(23), isDemo: true },
    { id: 'nth-13-r2', authorId: 'du-35', categorySlug: 'physics', topics: ['quantum'], body: 'Totally! "Information leakage to the environment" is clunkier than "looking," yet infinitely more accurate.', images: [], parentThoughtId: 'nth-13-r1', rootThoughtId: 'nth-13', viewsCount: 295, createdAt: hoursAgo(22), updatedAt: hoursAgo(22), isDemo: true },
    { id: 'nth-14-r1', authorId: 'du-8', categorySlug: 'business', topics: ['marketplaces', 'strategy'], body: 'True for fragmented local services; less true when supply density cuts delivery distance or matching time dramatically.', images: [], parentThoughtId: 'nth-14', rootThoughtId: 'nth-14', viewsCount: 190, createdAt: hoursAgo(26), updatedAt: hoursAgo(26), isDemo: true },
    { id: 'nth-17-r1', authorId: 'du-31', categorySlug: 'engineering', topics: ['batteries', 'materials'], body: 'The stack pressure footnote gets buried in paragraph 9 of every press release.', images: [], parentThoughtId: 'nth-17', rootThoughtId: 'nth-17', viewsCount: 360, createdAt: hoursAgo(35), updatedAt: hoursAgo(35), isDemo: true },
    { id: 'nth-19-r1', authorId: 'du-6', categorySlug: 'medicine', topics: ['clinical', 'epidemiology'], body: 'I make every med student compute NNT out loud during morning rounds. Changes how everyone talks to patients immediately.', images: [], parentThoughtId: 'nth-19', rootThoughtId: 'nth-19', viewsCount: 260, createdAt: hoursAgo(43), updatedAt: hoursAgo(43), isDemo: true },
    { id: 'nth-24-r1', authorId: 'du-16', categorySlug: 'mathematics', topics: ['power-law', 'statistics'], body: 'And stop fitting straight lines to cumulative histograms with naive OLS!', images: [], parentThoughtId: 'nth-24', rootThoughtId: 'nth-24', viewsCount: 210, createdAt: hoursAgo(67), updatedAt: hoursAgo(67), isDemo: true },
  ];

  // --- 16 Academic Questions + 30 Answers ---
  const questions: StoredQuestion[] = [
    { id: 'nq-1', title: 'Why does the Gibbs phenomenon overshoot stay near ~9% no matter how many Fourier terms you add?', body: 'When reconstructing a sharp square wave with partial sums, adding more harmonics narrows the ringing horizontally, yet the peak height refuses to vanish. What is the clean intuitive proof?', categorySlug: 'mathematics', tags: ['fourier', 'analysis', 'gibbs'], attachments: [], authorId: 'du-32', acceptedAnswerId: 'na-1', viewsCount: 412, createdAt: daysAgo(3), updatedAt: daysAgo(2), isDemo: true },
    { id: 'nq-2', title: 'How do you choose between raft consensus and simple primary-replica failover for a small regional cluster?', body: 'We run 3 nodes inside one metro region serving ~4k writes/sec. Is Paxos/Raft operational complexity justified over automated leader promotion with strict fencing tokens?', categorySlug: 'computer-science', tags: ['distributed-systems', 'raft', 'databases'], attachments: [], authorId: 'du-36', acceptedAnswerId: 'na-3', viewsCount: 528, createdAt: daysAgo(4), updatedAt: daysAgo(3), isDemo: true },
    { id: 'nq-3', title: 'When growing copper sulfate single crystals, why do small seed flaws multiply into cloudy twin plates?', body: 'Even after filtering twice through coffee paper, some batches suddenly turn opaque near the base. Should I slow cooling rate further or switch glassware?', categorySlug: 'chemistry', tags: ['crystallography', 'nucleation', 'lab'], attachments: [], authorId: 'du-25', acceptedAnswerId: 'na-5', viewsCount: 274, createdAt: daysAgo(5), updatedAt: daysAgo(4), isDemo: true },
    { id: 'nq-4', title: 'Why does decoherence destroy double-slit fringes without collapsing into a single classical trajectory?', body: 'I understand which-path entanglement diagonalizes the reduced density matrix — but students always ask why that alone doesn’t explain a single dot on the screen.', categorySlug: 'physics', tags: ['quantum', 'decoherence', 'measurement'], attachments: [], authorId: 'du-12', acceptedAnswerId: 'na-7', viewsCount: 642, createdAt: daysAgo(6), updatedAt: daysAgo(5), isDemo: true },
    { id: 'nq-5', title: 'How can small clinics distinguish benign early repolarization from true ST-elevation on a single tracing?', body: 'Looking for practical diagnostic cues residents should always compare against prior ECGs and clinical presentation.', categorySlug: 'medicine', tags: ['ecg', 'cardiology', 'diagnostics'], attachments: [], authorId: 'du-33', acceptedAnswerId: 'na-9', viewsCount: 486, createdAt: daysAgo(7), updatedAt: daysAgo(6), isDemo: true },
    { id: 'nq-6', title: 'Does raising minimum wage reduce employment when a local labor market exhibits monopsony power?', body: 'Standard competitive supply-demand predicts unemployment, yet several natural experiments show near-zero effects. How do economists reconcile both models cleanly?', categorySlug: 'economics', tags: ['labor-econ', 'monopsony', 'policy'], attachments: [], authorId: 'du-15', acceptedAnswerId: 'na-11', viewsCount: 391, createdAt: daysAgo(8), updatedAt: daysAgo(7), isDemo: true },
    { id: 'nq-7', title: 'Where is the cleanest boundary between copyrightable expression and uncopyrightable API structure in software?', body: 'Comparing EU software directive reasoning with post-Google v. Oracle US doctrine for teaching an intro tech-law seminar.', categorySlug: 'law', tags: ['copyright', 'apis', 'comparative-law'], attachments: [], authorId: 'du-18', acceptedAnswerId: 'na-13', viewsCount: 356, createdAt: daysAgo(9), updatedAt: daysAgo(8), isDemo: true },
    { id: 'nq-8', title: 'How do you estimate bearing pre-load loss during rapid thermal transients in high-speed micro-turbines?', body: 'Looking for practical starting rules before committing to a full coupled thermo-mechanical FEA sweep.', categorySlug: 'engineering', tags: ['turbomachinery', 'bearings', 'thermal'], attachments: [], authorId: 'du-20', acceptedAnswerId: 'na-15', viewsCount: 234, createdAt: daysAgo(10), updatedAt: daysAgo(9), isDemo: true },
    { id: 'nq-9', title: 'What explains why ancient Roman concrete harbors outlasted many modern Portland cement piers?', body: 'Is it solely pozzolanic volcanic ash, or do hot-mixed quicklime clasts play an equally large role in self-healing cracks?', categorySlug: 'humanities', tags: ['archaeology', 'materials', 'rome'], attachments: [], authorId: 'du-19', acceptedAnswerId: 'na-17', viewsCount: 518, createdAt: daysAgo(11), updatedAt: daysAgo(10), isDemo: true },
    { id: 'nq-10', title: 'When does customer acquisition payback mislead founders about true cohort health?', body: 'Seeing high blended payback look fine while net revenue retention deteriorates inside older cohorts.', categorySlug: 'business', tags: ['saas', 'cohorts', 'metrics'], attachments: [], authorId: 'du-8', acceptedAnswerId: 'na-19', viewsCount: 312, createdAt: daysAgo(12), updatedAt: daysAgo(11), isDemo: true },
    { id: 'nq-11', title: 'Why does pre-norm tend to stabilize deep transformers better than post-norm during early training?', body: 'Specifically interested in gradient magnitude flow through residual branches at initialization.', categorySlug: 'computer-science', tags: ['transformers', 'optimization', 'deep-learning'], attachments: [], authorId: 'du-4', acceptedAnswerId: null, viewsCount: 445, createdAt: daysAgo(13), updatedAt: daysAgo(12), isDemo: true },
    { id: 'nq-12', title: 'How do Bayesian hierarchical models prevent overfitting small subgroup sample sizes?', body: 'Looking for a concrete intuition for partial pooling compared to completely pooled vs. unpooled regressions.', categorySlug: 'mathematics', tags: ['bayes', 'hierarchical', 'statistics'], attachments: [], authorId: 'du-21', acceptedAnswerId: null, viewsCount: 289, createdAt: daysAgo(14), updatedAt: daysAgo(13), isDemo: true },
    { id: 'nq-13', title: 'What limits optical darkfield resolution compared to phase-contrast microscopy for live unstained cells?', body: 'Trying to advise undergrads choosing between ring-stop darkfield condensers and Zernike phase plates.', categorySlug: 'medicine', tags: ['microscopy', 'optics', 'cell-imaging'], attachments: [], authorId: 'du-1', acceptedAnswerId: null, viewsCount: 198, createdAt: daysAgo(15), updatedAt: daysAgo(15), isDemo: true },
    { id: 'nq-14', title: 'Why do solid-state sulfide electrolytes degrade rapidly under low stack pressure at room temperature?', body: 'Specifically curious about void formation during stripping vs. mechanical fracture during plating.', categorySlug: 'chemistry', tags: ['batteries', 'solid-state', 'interfaces'], attachments: [], authorId: 'du-31', acceptedAnswerId: null, viewsCount: 304, createdAt: daysAgo(16), updatedAt: daysAgo(16), isDemo: true },
    { id: 'nq-15', title: 'How should courts evaluate algorithmic audit logs submitted as business-record exceptions to hearsay?', body: 'What authentication threshold separates reproducible logs from opaque probabilistic outputs?', categorySlug: 'law', tags: ['evidence', 'ai-law', 'procedure'], attachments: [], authorId: 'du-28', acceptedAnswerId: null, viewsCount: 247, createdAt: daysAgo(17), updatedAt: daysAgo(17), isDemo: true },
    { id: 'nq-16', title: 'Why did 19th-century steam engineers discover efficiency limits empirically before entropy was formalized?', body: 'Tracing the interplay between practical indicator diagrams and Carnot/Clausius theoretical abstractions.', categorySlug: 'humanities', tags: ['history-of-science', 'thermodynamics', 'engineering'], attachments: [], authorId: 'du-10', acceptedAnswerId: null, viewsCount: 221, createdAt: daysAgo(18), updatedAt: daysAgo(18), isDemo: true },
  ];

  const answers: StoredAnswer[] = [
    { id: 'na-1', questionId: 'nq-1', authorId: 'du-2', body: 'The partial sum derivative near the jump turns into a Dirichlet kernel whose integral converges to the **sine integral Si(π) ≈ 1.8519**. Divide by π and subtract ½: you get `~0.0895` (nearly 9% of the jump height) independent of N. Increasing N squeezes the overshoot closer to the discontinuity instead of flattening it.', attachments: [], isAccepted: true, createdAt: daysAgo(2.5), updatedAt: daysAgo(2.5) },
    { id: 'na-2', questionId: 'nq-1', authorId: 'du-22', body: 'Worth adding: multiplying Fourier coefficients by a smooth **Lanczos σ-factor** or Fejér Cesàro window eliminates the overshoot completely at the small cost of slightly gentler edge steepness.', attachments: [], isAccepted: false, createdAt: daysAgo(2), updatedAt: daysAgo(2) },
    { id: 'na-3', questionId: 'nq-2', authorId: 'du-4', body: 'For 3 nodes at 4k writes/sec, Raft is actually quite manageable *if you adopt a battle-tested library* rather than writing it from scratch. The real win is eliminating silent split-brain during partial network brownouts—manual fencing scripts almost always break on the exact night two switches flap simultaneously.', attachments: [], isAccepted: true, createdAt: daysAgo(3.5), updatedAt: daysAgo(3.5) },
    { id: 'na-4', questionId: 'nq-2', authorId: 'du-26', body: 'Counterpoint: if you don’t need synchronous multi-AZ failover, a managed Postgres primary + synchronous standby gives you 99% of the durability guarantee with far easier debugging at 3 AM.', attachments: [], isAccepted: false, createdAt: daysAgo(3), updatedAt: daysAgo(3) },
    { id: 'na-5', questionId: 'nq-3', authorId: 'du-3', body: 'Coffee filters let microscopic dust motes pass that trigger **secondary nucleation**. Switch to a `0.45 μm` syringe filter, warm the clean beaker gently to dissolve stray seeds, and insulate the jar inside a thick cardboard sleeve so temperature drops slowly over days rather than hours.', attachments: [], isAccepted: true, createdAt: daysAgo(4.2), updatedAt: daysAgo(4.2) },
    { id: 'na-6', questionId: 'nq-3', authorId: 'du-31', body: 'Adding a drop of trace glycerol isn’t great for purity, so avoid chemistry hacks — vibration isolation and slow cooling solve 90% of twinning.', attachments: [], isAccepted: false, createdAt: daysAgo(4), updatedAt: daysAgo(4) },
    { id: 'na-7', questionId: 'nq-4', authorId: 'du-35', body: 'Great distinction. Decoherence explains **why interference vanishes locally** (phase information leaks into environmental degrees of freedom) and picks out the preferred pointer basis. It does *not* by itself select one single outcome over another — that remaining step is exactly where interpretations (Copenhagen, Many-Worlds, Bohmian) diverge.', attachments: [], isAccepted: true, createdAt: daysAgo(5.2), updatedAt: daysAgo(5.2) },
    { id: 'na-8', questionId: 'nq-4', authorId: 'du-29', body: 'Framing decoherence as "explaining the appearance of classicality without resolving the ontology of collapse" keeps students from feeling tricked.', attachments: [], isAccepted: false, createdAt: daysAgo(5), updatedAt: daysAgo(5) },
    { id: 'na-9', questionId: 'nq-5', authorId: 'du-6', body: 'Look at **shape, reciprocal change, and evolution over time**: benign early repolarization typically has concave upward ST elevation, J-point notching, zero reciprocal depression, and remains stable on serial tracings. True ischemia tends toward convex/horizontal elevation with dynamic evolution across serial ECGs.', attachments: [], isAccepted: true, createdAt: daysAgo(6.2), updatedAt: daysAgo(6.2) },
    { id: 'na-10', questionId: 'nq-5', authorId: 'du-21', body: 'Never rely on a single snapshot when symptoms evolve — repeating the tracing 15 minutes later catches far more subtle changes than agonizing over millimeter calipers.', attachments: [], isAccepted: false, createdAt: daysAgo(6), updatedAt: daysAgo(6) },
    { id: 'na-11', questionId: 'nq-6', authorId: 'du-7', body: 'When a firm has **wage-setting power** (monopsony), marginal labor cost sits above the labor supply curve. Raising a wage floor modestly below the competitive clearing wage removes the firm’s incentive to restrict hiring — so employment can actually remain flat or rise slightly until the floor overshoots productivity.', attachments: [], isAccepted: true, createdAt: daysAgo(7.1), updatedAt: daysAgo(7.1) },
    { id: 'na-12', questionId: 'nq-6', authorId: 'du-30', body: 'Search frictions and switching costs create modest monopsony power even when multiple employers exist on the same street — it doesn’t require a single factory town.', attachments: [], isAccepted: false, createdAt: daysAgo(7), updatedAt: daysAgo(7) },
    { id: 'na-13', questionId: 'nq-7', authorId: 'du-28', body: 'The cleanest test contrasts **creative implementation** (protectable) against **functional interoperability interfaces** (often unprotectable or fair use). The US Court leaned heavily on transformative reimplementation across distinct platforms, whereas the EU directive explicitly carves out decompilation needed solely for interoperability.', attachments: [], isAccepted: true, createdAt: daysAgo(8.1), updatedAt: daysAgo(8.1) },
    { id: 'na-14', questionId: 'nq-7', authorId: 'du-9', body: 'Teach students that licensing terms often eclipse default copyright law in commercial practice — courts usually resolve API disputes through contract clauses first when available.', attachments: [], isAccepted: false, createdAt: daysAgo(8), updatedAt: daysAgo(8) },
    { id: 'na-15', questionId: 'nq-8', authorId: 'du-5', body: 'Start with a 1D differential expansion check between shaft, inner race, outer race, and housing: `Δδ = α_s L ΔT_s - α_h L ΔT_h`. Because the inner race heats significantly faster during startup, spring-loaded wavy washers or ceramic hybrid balls help buffer transient preload spikes before running full FEA.', attachments: [], isAccepted: true, createdAt: daysAgo(9.1), updatedAt: daysAgo(9.1) },
    { id: 'na-16', questionId: 'nq-9', authorId: 'du-13', body: 'Both matter! Recent microscopy shows **hot-mixed quicklime clasts** survived inside the cured mortar. When seawater seeps into micro-cracks, calcium dissolves and recrystallizes as fresh calcite, effectively autogenously sealing the fissure.', attachments: [], isAccepted: true, createdAt: daysAgo(10.1), updatedAt: daysAgo(10.1) },
    { id: 'na-17', questionId: 'nq-10', authorId: 'du-34', body: 'Blended payback hides **cohort mix shift**. A flood of cheap new SMB accounts can drag average payback down even while enterprise expansion quietly stalls and annual churn ticks upward inside mature vintages.', attachments: [], isAccepted: true, createdAt: daysAgo(11.1), updatedAt: daysAgo(11.1) },
    { id: 'na-18', questionId: 'nq-11', authorId: 'du-11', body: 'With Pre-Norm, the identity residual highway carries gradients straight back to early layers without passing through LayerNorm scaling factors at every hop. You don’t need a delicate warmup schedule just to keep initial updates stable.', attachments: [], isAccepted: false, createdAt: daysAgo(12), updatedAt: daysAgo(12) },
    { id: 'na-19', questionId: 'nq-12', authorId: 'du-16', body: 'Partial pooling shrinks noisy tiny groups gently toward the global average, while letting large data-rich groups speak mostly for themselves. Think of it as automatic skepticism scaled cleanly by sample size.', attachments: [], isAccepted: false, createdAt: daysAgo(13), updatedAt: daysAgo(13) },
    { id: 'na-20', questionId: 'nq-13', authorId: 'du-14', body: 'Darkfield shines for spotting tiny high-contrast edges (spores, cilia, silica outlines), though bright out-of-focus halos can obscure subtle internal organelles where phase contrast wins.', attachments: [], isAccepted: false, createdAt: daysAgo(14), updatedAt: daysAgo(14) },
    { id: 'na-21', questionId: 'nq-14', authorId: 'du-17', body: 'During stripping, lithium atoms vacate the interface faster than bulk creep can refill them — opening microscopic voids that concentrate local current density and trigger dendrites on the very next charge cycle.', attachments: [], isAccepted: false, createdAt: daysAgo(15), updatedAt: daysAgo(15) },
    { id: 'na-22', questionId: 'nq-15', authorId: 'du-18', body: 'Authentication hinges on immutable write-once logging, documented version hashes, and expert testimony explaining deterministic provenance rather than treating the software box as an infallible witness.', attachments: [], isAccepted: false, createdAt: daysAgo(16), updatedAt: daysAgo(16) },
    { id: 'na-23', questionId: 'nq-16', authorId: 'du-10', body: 'Practical pressure-volume indicator cards let engine builders *measure* lost work decades before theoretical thermodynamics had vocabulary for entropy or irreversible loss.', attachments: [], isAccepted: false, createdAt: daysAgo(17), updatedAt: daysAgo(17) },
  ];

  // --- 12 Brainstorm Sessions + 34 Ideas (with constructive disagreement) ---
  const brainstormSpecs: Array<{
    id: string; title: string; prompt: string; categorySlug: string; tags: string[]; authorId: string; status: 'open' | 'synthesized'; daysAgo: number;
    ideas: Array<{ approach: BrainstormApproach; title: string; body: string; authorId: string }>;
  }> = [
    {
      id: 'nbs-1', title: 'Should peer-reviewed journals require open runnable notebooks for computational papers?', prompt: 'Debate the friction, reproducibility payoff, and equity concerns for small labs without dedicated software engineers.', categorySlug: 'computer-science', tags: ['reproducibility', 'open-science', 'publishing'], authorId: 'du-11', status: 'open', daysAgo: 2,
      ideas: [
        { approach: 'proposal', title: 'Require minimal toy-scale reproduction scripts', body: 'Rather than forcing full GPU cluster runs, mandate a pinned container that reproduces Table 1 on a tiny public subset in under 5 minutes.', authorId: 'du-4' },
        { approach: 'critique', title: 'Watch out for unfunded maintenance burden', body: 'Small university labs don’t have DevOps staff. Making Docker packaging mandatory could widen the gap between corporate AI labs and independent researchers.', authorId: 'du-29' },
        { approach: 'synthesis', title: 'Reviewer-tested badge + funded replication grants', body: 'Start with opt-in "Verified Runnable" badges supported by paid grad-student reviewers before imposing hard publication gates.', authorId: 'du-21' },
      ],
    },
    {
      id: 'nbs-2', title: 'Reimagining introductory physics labs to stop rewarding cookbook compliance', prompt: 'How do we redesign 2-hour undergrad optics and mechanics labs so students actually confront measurement uncertainty instead of fudging numbers toward a textbook answer?', categorySlug: 'physics', tags: ['education', 'optics', 'uncertainty'], authorId: 'du-1', status: 'open', daysAgo: 3,
      ideas: [
        { approach: 'proposal', title: 'Hide the theoretical target constant until submission', body: 'Grade strictly on error propagation reasoning and honest calibration logs — never on how close the mean lands to the textbook number.', authorId: 'du-12' },
        { approach: 'evidence', title: 'Two-week iterative instrument builds outperform one-shots', body: 'When groups rebuild the same setup next week after seeing their variance plot, systematic error intuition jumps dramatically.', authorId: 'du-35' },
        { approach: 'critique', title: 'Keep scaffolding for complete beginners', body: 'Purely open-ended labs frustrate first-year students unless there’s a quick 15-minute alignment walkthrough first.', authorId: 'du-24' },
      ],
    },
    {
      id: 'nbs-3', title: 'Practical frameworks for regulating consumer AI pricing algorithms', prompt: 'How do antitrust authorities police tacit algorithmic collusion without banning legitimate dynamic inventory optimization?', categorySlug: 'law', tags: ['antitrust', 'pricing', 'regulation'], authorId: 'du-9', status: 'open', daysAgo: 4,
      ideas: [
        { approach: 'proposal', title: 'Outlaw shared competitor-private data pools', body: 'Let firms optimize on their own sales history freely, yet prohibit pooled real-time pricing engines that synchronize rival quotes.', authorId: 'du-7' },
        { approach: 'critique', title: 'Defining "shared algorithmic intent" is legally murky', body: 'Two independent reinforcement learners reading public web prices can still learn parallel markups with zero explicit sharing.', authorId: 'du-28' },
        { approach: 'evidence', title: 'Mandatory audit trails + explainability triggers', body: 'Require algorithmic price-recommendation vendors to retain feature-importance snapshots whenever price bands move synchronously.', authorId: 'du-18' },
      ],
    },
    {
      id: 'nbs-4', title: 'Redesigning urban cooling corridors without relying purely on AC', prompt: 'Combining solar geometry, shade trees, albedo materials, and wind-channel street orientation inside dense historic cities.', categorySlug: 'engineering', tags: ['climate', 'urbanism', 'passive-cooling'], authorId: 'du-27', status: 'synthesized', daysAgo: 5,
      ideas: [
        { approach: 'proposal', title: 'Shade asphalt first, roof albedo second', body: 'Street-level radiant temperature drives pedestrian heat stress far more immediately than distant white rooftops.', authorId: 'du-13' },
        { approach: 'evidence', title: 'Permeable stone cuts nighttime heat retention', body: 'Measured dusk surface deltas show 4–6°C cooler evenings along shaded tree-lined limestone walks versus blacktop.', authorId: 'du-24' },
        { approach: 'synthesis', title: 'Pair micro-plaza fountains with night-flush vents', body: 'Targeted evaporative strips placed along natural prevailing breeze axes maximize comfort per liter of reclaimed water.', authorId: 'du-5' },
      ],
    },
    {
      id: 'nbs-5', title: 'Designing calmer clinical handoff notes that cut diagnostic anchoring', prompt: 'How can resident shift summaries surface raw uncertainty clearly instead of unconsciously locking the next clinician into an early guess?', categorySlug: 'medicine', tags: ['clinical', 'ux', 'diagnostics'], authorId: 'du-6', status: 'open', daysAgo: 6,
      ideas: [
        { approach: 'proposal', title: 'Mandatory "Top 2 What-If-I’m-Wrong" line', body: 'Every handoff block explicitly lists two plausible alternative diagnoses and the single finding that would trigger re-evaluation.', authorId: 'du-21' },
        { approach: 'critique', title: 'Beware note bloat during high-volume nights', body: 'If templates add four extra mandatory paragraphs, exhausted residents copy-paste boilerplate and ignore all of it.', authorId: 'du-33' },
      ],
    },
    {
      id: 'nbs-6', title: 'Greening university organic chemistry teaching labs without losing rigor', prompt: 'Swapping toxic legacy solvents and reducing reagent scale while keeping realistic purification and characterization training.', categorySlug: 'chemistry', tags: ['green-chem', 'solvents', 'curriculum'], authorId: 'du-25', status: 'open', daysAgo: 7,
      ideas: [
        { approach: 'proposal', title: 'Micro-scale glassware + ethyl acetate replacements', body: 'Halves waste disposal costs while teaching sharper pipette precision and greener workup design.', authorId: 'du-3' },
        { approach: 'evidence', title: 'Inline TLC tracking builds intuition fast', body: 'Students understand reaction kinetics far better when monitoring micro-scale conversion every 10 minutes.', authorId: 'du-17' },
      ],
    },
    {
      id: 'nbs-7', title: 'Can independent digital archives survive platform churn for 50+ years?', prompt: 'Preserving high-res maps, diagrams, and community knowledge across shifting file formats, storage costs, and governance models.', categorySlug: 'humanities', tags: ['archives', 'preservation', 'open-web'], authorId: 'du-10', status: 'open', daysAgo: 8,
      ideas: [
        { approach: 'proposal', title: 'Open plain-text + SVG/PNG bundle exports', body: 'Every user collection should export cleanly as a self-contained static folder readable decades later without proprietary readers.', authorId: 'du-19' },
        { approach: 'critique', title: 'Funding storage beats picking file formats', body: 'Technology rarely kills archives — abandoned hosting bills and legal uncertainty do. Cooperative endowments matter most.', authorId: 'du-29' },
      ],
    },
    {
      id: 'nbs-8', title: 'Fixing incentive misalignment in SaaS usage-based pricing', prompt: 'When customers fear surprise bills, they throttle adoption. How do you price fairly for both bursty power users and small teams?', categorySlug: 'business', tags: ['pricing', 'saas', 'strategy'], authorId: 'du-23', status: 'open', daysAgo: 9,
      ideas: [
        { approach: 'proposal', title: 'Predictable seat floor + transparent overage caps', body: 'Include generous pooled usage inside the base tier and hard budget alerts before billing jumps a single dollar.', authorId: 'du-8' },
        { approach: 'critique', title: 'Seat pricing breaks when automation cuts headcount', body: 'If one script replaces five analysts, pure seat pricing penalizes product success.', authorId: 'du-34' },
      ],
    },
    {
      id: 'nbs-9', title: 'What mathematical concepts deserve visual intuition before formal epsilon-delta proofs?', prompt: 'Ordering calculus, linear algebra, and probability courses so geometry builds curiosity instead of memorization.', categorySlug: 'mathematics', tags: ['pedagogy', 'visual-math', 'proofs'], authorId: 'du-2', status: 'open', daysAgo: 10,
      ideas: [
        { approach: 'proposal', title: 'Eigenvectors as unrotated stretch axes on grids', body: 'Animate a unit circle distorting into an ellipse on day one before writing a single determinant matrix.', authorId: 'du-32' },
        { approach: 'critique', title: 'Don’t delay precision too long', body: 'Intuition makes wonderful maps, yet counterexamples (like nowhere-differentiable curves) prove why formal rigor matters.', authorId: 'du-22' },
      ],
    },
    {
      id: 'nbs-10', title: 'Evaluating local-first sync vs. central servers for collaborative science notebooks', prompt: 'Field biologists and astronomers lose internet constantly — how should conflict resolution work when merging tabular lab logs?', categorySlug: 'computer-science', tags: ['local-first', 'crdts', 'fieldwork'], authorId: 'du-36', status: 'open', daysAgo: 11,
      ideas: [
        { approach: 'proposal', title: 'Append-only measurement logs with explicit review', body: 'Never silently overwrite conflicting sensor values; preserve both stamped rows side-by-side for human inspection.', authorId: 'du-26' },
      ],
    },
    {
      id: 'nbs-11', title: 'Carbon-pricing equity: rebates vs. targeted green transit investment', prompt: 'Debating political durability and household incidence of flat dividend checks versus infrastructure funding.', categorySlug: 'economics', tags: ['climate-econ', 'policy', 'taxation'], authorId: 'du-15', status: 'open', daysAgo: 12,
      ideas: [
        { approach: 'proposal', title: 'Start with transparent equal dividend rebates', body: 'Most lower-income households come out net positive immediately, building durable voter trust.', authorId: 'du-30' },
        { approach: 'critique', title: 'Rural commuters face inelastic fuel costs', body: 'Uniform checks under-compensate long-distance regions lacking rail alternatives unless adjusted slightly.', authorId: 'du-7' },
      ],
    },
    {
      id: 'nbs-12', title: 'Lightweight fatigue inspection workflows for small-batch titanium parts', prompt: 'Catching subsurface defects cheaply without slowing prototype iteration loops to a crawl.', categorySlug: 'engineering', tags: ['aerospace', 'ndt', 'titanium'], authorId: 'du-5', status: 'open', daysAgo: 13,
      ideas: [
        { approach: 'proposal', title: 'Combine optical loupe + resonant acoustic tap test', body: 'Fast screening catches gross surface cracks and delamination instantly before selective CT scans.', authorId: 'du-31' },
      ],
    },
  ];

  const brainstormSessions: StoredBrainstormSession[] = brainstormSpecs.map((b) => ({
    id: b.id,
    title: b.title,
    prompt: b.prompt,
    categorySlug: b.categorySlug,
    tags: b.tags,
    authorId: b.authorId,
    status: b.status,
    isDemo: true,
    createdAt: daysAgo(b.daysAgo),
    updatedAt: daysAgo(Math.max(1, b.daysAgo - 1)),
  }));

  const brainstormIdeas: StoredBrainstormIdea[] = [];
  const brainstormReplies: StoredBrainstormReply[] = [];
  let ideaIdx = 1;
  let replyIdx = 1;
  for (const b of brainstormSpecs) {
    for (const i of b.ideas) {
      const id = `nbi-${ideaIdx++}`;
      brainstormIdeas.push({
        id,
        sessionId: b.id,
        authorId: i.authorId,
        approach: i.approach,
        title: i.title,
        body: i.body,
        createdAt: daysAgo(Math.max(0.5, b.daysAgo - 0.5)),
      });
      if (ideaIdx % 3 === 0) {
        const responder = userIds[(ideaIdx * 5) % userIds.length];
        brainstormReplies.push({
          id: `nbr-${replyIdx++}`,
          ideaId: id,
          sessionId: b.id,
          authorId: responder === i.authorId ? userIds[0] : responder,
          body: 'Solid trade-off — would love to test this with a small pilot group before rolling it out broadly.',
          createdAt: daysAgo(Math.max(0.2, b.daysAgo - 0.8)),
        });
      }
    }
  }

  // --- Subject Communities ---
  const communities: StoredCommunity[] = [
    { id: 'ncom-physics', slug: 'optics-quantum-lab', name: 'Optics & Quantum Lab', description: 'Interferometry notes, wave mechanics debates, telescope calibration, and lab-bench photography.', categorySlug: 'physics', creatorId: 'du-1', guidelines: 'Share experimental uncertainty bars alongside neat plots.', createdAt: daysAgo(90) },
    { id: 'ncom-math', slug: 'visual-mathematics', name: 'Visual Mathematics', description: 'Geometry proofs, Fourier intuition, Bayesian inference, and clean mathematical diagrams.', categorySlug: 'mathematics', creatorId: 'du-2', guidelines: 'Include a plain-language geometric intuition with symbolic derivations.', createdAt: daysAgo(85) },
    { id: 'ncom-cs', slug: 'systems-ml-notes', name: 'Systems & ML Notes', description: 'Databases, transformers, compilers, and honest latency benchmarks.', categorySlug: 'computer-science', creatorId: 'du-4', guidelines: 'Post hardware specs and reproducible scripts when sharing timings.', createdAt: daysAgo(80) },
    { id: 'ncom-med', slug: 'clinical-visuals', name: 'Clinical & Visual Medicine', description: 'ECG pattern drills, microscopy plates, epidemiology critique, and medical illustration.', categorySlug: 'medicine', creatorId: 'du-6', guidelines: 'Educational anonymized case discussions only — never private patient data.', createdAt: daysAgo(75) },
    { id: 'ncom-econ', slug: 'markets-law-policy', name: 'Markets, Law & Policy', description: 'Where industrial organization, game theory, antitrust rulings, and governance meet.', categorySlug: 'economics', creatorId: 'du-7', guidelines: 'Separate empirical evidence clearly from normative policy opinions.', createdAt: daysAgo(70) },
    { id: 'ncom-hum', slug: 'science-history-archive', name: 'History of Science Archive', description: 'Classic treatises, star atlases, epigraphy, and the philosophy behind scientific models.', categorySlug: 'humanities', creatorId: 'du-10', guidelines: 'Cite archive collections, eras, or primary manuscripts where possible.', createdAt: daysAgo(65) },
  ];

  const communityMembers: StoredCommunityMember[] = [];
  for (const com of communities) {
    const memberCount = 8 + Math.floor(rand() * 10);
    const chosen = new Set<string>([com.creatorId]);
    while (chosen.size < memberCount) {
      chosen.add(userIds[Math.floor(rand() * userIds.length)]);
    }
    for (const uid of chosen) {
      communityMembers.push({ communityId: com.id, userId: uid, joinedAt: daysAgo(10 + Math.floor(rand() * 50)) });
    }
  }

  const communityPosts: StoredCommunityPost[] = [
    { id: 'ncp-1', communityId: 'ncom-physics', authorId: 'du-1', title: 'Quick beam-splitter alignment checklist', body: 'Always lock two orthogonal degrees of freedom with two far-apart iris diaphragms before touching the reference mirror.', attachments: [{ id: 'natt-1', name: 'Double-Slit Plate', url: '/artwork/diag_doubleslit.svg', kind: 'image', mimeType: 'image/svg+xml', sizeBytes: 1800 }], createdAt: daysAgo(4) },
    { id: 'ncp-2', communityId: 'ncom-math', authorId: 'du-16', title: 'Base-rate neglect cheat sheet', body: 'Draw a 1,000-person frequency tree before reading any diagnostic test sensitivity headline.', attachments: [{ id: 'natt-2', name: 'Bayesian Curves', url: '/artwork/diag_bayes.svg', kind: 'image', mimeType: 'image/svg+xml', sizeBytes: 1600 }], createdAt: daysAgo(3) },
    { id: 'ncp-3', communityId: 'ncom-cs', authorId: 'du-11', title: 'Attention scaling note (1/√d_k)', body: 'A short reference visual mapping softmax saturation when dot products grow with embedding width.', attachments: [{ id: 'natt-3', name: 'Self-Attention Flow', url: '/artwork/diag_attention.svg', kind: 'image', mimeType: 'image/svg+xml', sizeBytes: 1700 }], createdAt: daysAgo(2) },
  ];

  // --- Varied Realistic Follows Graph (organic follower variance: ~4 to ~20 per user) ---
  const follows: StoredFollow[] = [];
  const followSet = new Set<string>();
  const allTargets = [...userIds, 'u-clara', 'u-henrik', 'u-kenji', 'u-mateo', 'u-amara', 'u-sofia'];
  for (const follower of userIds) {
    const count = 4 + Math.floor(rand() * 11);
    for (let k = 0; k < count; k++) {
      // Bias slightly toward early charismatic accounts for natural power-law spread
      const pickIdx = rand() < 0.4 ? Math.floor(rand() * 12) : Math.floor(rand() * allTargets.length);
      const target = allTargets[pickIdx];
      if (target === follower) continue;
      const key = `${follower}->${target}`;
      if (followSet.has(key)) continue;
      followSet.add(key);
      follows.push({ followerId: follower, followingId: target, createdAt: daysAgo(Math.floor(rand() * 90)) });
    }
  }

  // --- Likes, Comments, Thought Likes/Reposts/Bookmarks, Votes, Poll Votes, Topics ---
  const likes: StoredLike[] = [];
  const likeSet = new Set<string>();
  for (const p of pins) {
    const targetLikes = 2 + Math.floor(rand() * 14);
    for (let i = 0; i < targetLikes; i++) {
      const uid = userIds[Math.floor(rand() * userIds.length)];
      const key = `${uid}:${p.id}`;
      if (likeSet.has(key)) continue;
      likeSet.add(key);
      likes.push({ userId: uid, pinId: p.id, createdAt: daysAgo(Math.floor(rand() * 10)) });
    }
  }

  const pinCommentTexts = [
    'Crisp framing — saving this straight to my seminar reference board.',
    'The lighting separation here makes every detail effortless to inspect.',
    'Do you have the raw parameters or notes used for this setup?',
    'Instantly explained a concept my textbook took six pages to muddle.',
    'Love seeing real benchwork mixed alongside clean schematic diagrams.',
    'Wait — shouldn’t the gradient on the left edge steepen slightly at higher N?',
  ];
  const comments: StoredComment[] = [];
  for (let i = 0; i < 20; i++) {
    const pin = pins[i % pins.length];
    const uid = userIds[(i * 7 + 3) % userIds.length];
    comments.push({
      id: `nc-${i + 1}`,
      pinId: pin.id,
      userId: uid === pin.uploaderId ? userIds[(i + 2) % userIds.length] : uid,
      body: pinCommentTexts[i % pinCommentTexts.length],
      createdAt: daysAgo(Math.floor(rand() * 8) + 0.5),
    });
  }

  const thoughtLikes: StoredThoughtLike[] = [];
  const thoughtReposts: StoredThoughtRepost[] = [];
  const thoughtBookmarks: StoredThoughtBookmark[] = [];
  const pollVotes: StoredPollVote[] = [];
  const tLikeSet = new Set<string>();
  const tRepSet = new Set<string>();
  const tBmSet = new Set<string>();

  for (const t of thoughtSpecs) {
    if (t.parentThoughtId) continue;
    const likeCount = 2 + Math.floor(rand() * 16);
    for (let i = 0; i < likeCount; i++) {
      const uid = userIds[Math.floor(rand() * userIds.length)];
      const key = `${uid}:${t.id}`;
      if (!tLikeSet.has(key)) {
        tLikeSet.add(key);
        thoughtLikes.push({ userId: uid, thoughtId: t.id, createdAt: hoursAgo(Math.floor(rand() * 36) + 0.2) });
      }
    }
    const repCount = Math.floor(rand() * 6);
    for (let i = 0; i < repCount; i++) {
      const uid = userIds[Math.floor(rand() * userIds.length)];
      const key = `${uid}:${t.id}`;
      if (!tRepSet.has(key)) {
        tRepSet.add(key);
        thoughtReposts.push({ userId: uid, thoughtId: t.id, createdAt: hoursAgo(Math.floor(rand() * 28) + 0.3) });
      }
    }
    const bmCount = Math.floor(rand() * 4);
    for (let i = 0; i < bmCount; i++) {
      const uid = userIds[Math.floor(rand() * userIds.length)];
      const key = `${uid}:${t.id}`;
      if (!tBmSet.has(key)) {
        tBmSet.add(key);
        thoughtBookmarks.push({ userId: uid, thoughtId: t.id, createdAt: hoursAgo(Math.floor(rand() * 20) + 0.3) });
      }
    }
    if (t.poll) {
      const voters = userIds.slice(0, 14 + Math.floor(rand() * 10));
      for (const vid of voters) {
        const opt = t.poll.options[Math.floor(rand() * t.poll.options.length)];
        pollVotes.push({ userId: vid, thoughtId: t.id, optionId: opt.id, createdAt: hoursAgo(Math.floor(rand() * 12) + 0.5) });
      }
    }
  }

  const votes: StoredVote[] = [];
  for (const q of questions) {
    const count = 2 + Math.floor(rand() * 9);
    const chosen = new Set<string>();
    for (let i = 0; i < count; i++) {
      const uid = userIds[Math.floor(rand() * userIds.length)];
      if (chosen.has(uid)) continue;
      chosen.add(uid);
      votes.push({ userId: uid, targetType: 'question', targetId: q.id, value: 1, createdAt: daysAgo(Math.floor(rand() * 6)) });
    }
  }
  for (const a of answers) {
    const count = 1 + Math.floor(rand() * 7);
    const chosen = new Set<string>();
    for (let i = 0; i < count; i++) {
      const uid = userIds[Math.floor(rand() * userIds.length)];
      if (chosen.has(uid)) continue;
      chosen.add(uid);
      votes.push({ userId: uid, targetType: 'answer', targetId: a.id, value: 1, createdAt: daysAgo(Math.floor(rand() * 5)) });
    }
  }
  for (const bi of brainstormIdeas) {
    const count = 1 + Math.floor(rand() * 6);
    const chosen = new Set<string>();
    for (let i = 0; i < count; i++) {
      const uid = userIds[Math.floor(rand() * userIds.length)];
      if (chosen.has(uid)) continue;
      chosen.add(uid);
      votes.push({ userId: uid, targetType: 'brainstorm_idea', targetId: bi.id, value: 1, createdAt: daysAgo(Math.floor(rand() * 4)) });
    }
  }

  const threadComments: StoredThreadComment[] = [
    { id: 'ntc-1', parentType: 'answer', parentId: 'na-1', questionId: 'nq-1', authorId: 'du-32', body: 'Evaluating Si(π)/π − ½ directly made it click immediately — thanks!', createdAt: daysAgo(2) },
    { id: 'ntc-2', parentType: 'answer', parentId: 'na-3', questionId: 'nq-2', authorId: 'du-36', body: 'Good point about partial brownouts; that’s usually where ad-hoc failover scripts fail.', createdAt: daysAgo(3) },
    { id: 'ntc-3', parentType: 'answer', parentId: 'na-7', questionId: 'nq-4', authorId: 'du-12', body: 'Stealing that pointer-basis framing for next week’s discussion section.', createdAt: daysAgo(4.5) },
  ];

  const topicList = ['optics', 'fourier', 'distributed-systems', 'bayesian-stats', 'transformers', 'cardiology', 'antitrust', 'game-theory', 'microscopy', 'history-of-science', 'thermodynamics', 'quantum'];
  const topicFollows: StoredTopicFollow[] = [];
  for (const uid of userIds.slice(0, 24)) {
    const tp1 = topicList[Math.floor(rand() * topicList.length)];
    const tp2 = topicList[Math.floor(rand() * topicList.length)];
    topicFollows.push({ userId: uid, topic: tp1, createdAt: daysAgo(15) });
    if (tp2 !== tp1) topicFollows.push({ userId: uid, topic: tp2, createdAt: daysAgo(12) });
  }

  // --- Curated Sample Boards (saved collections per demo user) ---
  const boards: StoredBoard[] = [
    { id: 'nb-1', ownerId: 'du-1', name: 'Optics & Wave Plates', description: 'Reference prism experiments, interference schematics, and lens diagrams.', isPublic: true, pinIds: ['np-1', 'np-8', 'np-27', 'np-30'], savedItems: [{ type: 'thought', itemId: 'nth-13', addedAt: daysAgo(2) }, { type: 'question', itemId: 'nq-4', addedAt: daysAgo(3) }], createdAt: daysAgo(30), updatedAt: daysAgo(2) },
    { id: 'nb-2', ownerId: 'du-11', name: 'ML & Systems Intuition', description: 'Diagrams worth keeping open while reading architecture papers.', isPublic: true, pinIds: ['np-10', 'np-12', 'np-21', 'np-32'], savedItems: [{ type: 'thought', itemId: 'nth-2', addedAt: daysAgo(1) }, { type: 'brainstorm', itemId: 'nbs-1', addedAt: daysAgo(2) }], createdAt: daysAgo(28), updatedAt: daysAgo(1) },
    { id: 'nb-3', ownerId: 'du-2', name: 'Visual Proofs', description: 'Clean geometric and analytic diagrams for lectures.', isPublic: true, pinIds: ['np-7', 'np-11', 'np-17', 'np-18', 'np-29'], savedItems: [{ type: 'question', itemId: 'nq-1', addedAt: daysAgo(2) }], createdAt: daysAgo(26), updatedAt: daysAgo(2) },
    { id: 'nb-4', ownerId: 'du-6', name: 'Diagnostic Visuals', description: 'Quick bedside references for ECGs, microscopy, and risk ratios.', isPublic: true, pinIds: ['np-4', 'np-14', 'np-29'], savedItems: [{ type: 'thought', itemId: 'nth-19', addedAt: daysAgo(3) }], createdAt: daysAgo(24), updatedAt: daysAgo(3) },
    { id: 'nb-5', ownerId: 'du-7', name: 'Markets & Incentives', description: 'Models, payoff matrices, and antitrust comparison charts.', isPublic: true, pinIds: ['np-13', 'np-16', 'np-22', 'np-28'], savedItems: [{ type: 'brainstorm', itemId: 'nbs-3', addedAt: daysAgo(3) }], createdAt: daysAgo(22), updatedAt: daysAgo(3) },
    { id: 'nb-6', ownerId: 'du-3', name: 'Materials & Labs', description: 'Crystal specimens, molecular orbitals, and metallurgy photos.', isPublic: true, pinIds: ['np-2', 'np-3', 'np-15', 'np-26'], savedItems: [{ type: 'question', itemId: 'nq-3', addedAt: daysAgo(4) }], createdAt: daysAgo(20), updatedAt: daysAgo(4) },
  ];

  // --- Sample Direct Messages ---
  const messages: StoredDirectMessage[] = [
    { id: 'nm-1', senderId: 'du-12', recipientId: 'du-1', body: 'Hey Nadia — did those pneumatic isolator pads actually calm the afternoon drift?', read: true, createdAt: hoursAgo(6) },
    { id: 'nm-2', senderId: 'du-1', recipientId: 'du-12', body: 'Cut it by about half! Still scheduling precision runs after 6 PM just to dodge the elevator though.', read: true, createdAt: hoursAgo(5) },
    { id: 'nm-3', senderId: 'du-11', recipientId: 'du-2', body: 'Your Fourier partial sums SVG worked wonderfully in my seminar slides today — thank you for posting it.', read: false, createdAt: hoursAgo(3) },
    { id: 'nm-4', senderId: 'du-21', recipientId: 'du-16', body: 'Putting together a sensitivity-analysis checklist for clinicians. Mind reviewing the weakly informative prior section?', read: false, createdAt: hoursAgo(2) },
  ];

  return {
    categories: EXPANSION_CATEGORIES,
    users,
    pins,
    thoughts: thoughtSpecs,
    questions,
    answers,
    threadComments,
    votes,
    brainstormSessions,
    brainstormIdeas,
    brainstormReplies,
    communities,
    communityMembers,
    communityPosts,
    follows,
    likes,
    comments,
    thoughtLikes,
    thoughtReposts,
    thoughtBookmarks,
    pollVotes,
    topicFollows,
    boards,
    messages,
  };
}
