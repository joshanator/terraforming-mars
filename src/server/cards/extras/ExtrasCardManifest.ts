import {CardName} from '@/common/cards/CardName';
import {ModuleManifest} from '@/server/cards/ModuleManifest';
import {FloydContinuum} from '@/server/cards/extras/FloydContinuum';
import {NewHolland} from '@/server/cards/extras/NewHolland';
import {PolderTechDutch} from '@/server/cards/extras/PolderTechDutch';
import {QuantumResearch} from '@/server/cards/extras/QuantumResearch';
import {
  AetherOceanEngine,
  AtmoCondenserArray,
  BioGenesisVault,
  ChronoErasureMatrix,
  CryoTerraformingSpire,
  GenesisWorldEngine,
  HeliosDysonRelay,
  MartianSingularityCore,
  OmegaRecursionCore,
  OrbitalSolarHarvester,
  QuantumForge,
  SyndicateReplicator,
  TerraformingOverdrive,
} from '@/server/cards/roguelike/RoguelikeCustomCards';

export const EXTRAS_CARD_MANIFEST = new ModuleManifest({
  module: 'extras',
  projectCards: {
    // Dutch Open
    [CardName.FLOYD_CONTINUUM]: {Factory: FloydContinuum},
    [CardName.NEW_HOLLAND]: {Factory: NewHolland},
    [CardName.QUANTUM_RESEARCH]: {Factory: QuantumResearch},
    // Roguelike Custom Cards (injected only when unlocked on a Roguelike profile)
    [CardName.ORBITAL_SOLAR_HARVESTER]: {Factory: OrbitalSolarHarvester},
    [CardName.QUANTUM_FORGE]: {Factory: QuantumForge},
    [CardName.BIO_GENESIS_VAULT]: {Factory: BioGenesisVault},
    [CardName.AETHER_OCEAN_ENGINE]: {Factory: AetherOceanEngine},
    [CardName.TERRAFORMING_OVERDRIVE]: {Factory: TerraformingOverdrive},
    [CardName.MARTIAN_SINGULARITY_CORE]: {Factory: MartianSingularityCore},
    [CardName.ATMO_CONDENSER_ARRAY]: {Factory: AtmoCondenserArray},
    [CardName.CRYO_TERRAFORMING_SPIRE]: {Factory: CryoTerraformingSpire},
    [CardName.SYNDICATE_REPLICATOR]: {Factory: SyndicateReplicator},
    [CardName.HELIOS_DYSON_RELAY]: {Factory: HeliosDysonRelay},
    [CardName.CHRONO_ERASURE_MATRIX]: {Factory: ChronoErasureMatrix},
    [CardName.GENESIS_WORLD_ENGINE]: {Factory: GenesisWorldEngine},
    [CardName.OMEGA_RECURSION_CORE]: {Factory: OmegaRecursionCore},
  },
  corporationCards: {
    // Dutch Open
    [CardName.POLDERTECH_DUTCH]: {Factory: PolderTechDutch},
  },
});
