import type { ConstructionId } from '../constructions';
import type { ConstructionModule, Exercise } from '../types';
import { congiuntivoImperfetto, congiuntivoPassato, congiuntivoPresente } from './congiuntivo';
import {
  condizionalePassato, condizionalePresente, periodoIpotetico1, periodoIpotetico2, periodoIpotetico3,
} from './ipotesi';
import { futuro, gerundio, imperativo, passatoProssimoImperfetto, trapassatoProssimo } from './tempi';
import { ciNe, pronomiCombinati, pronomiRelativi, siImpersonale } from './pronomi';
import { connettivi, discorsoIndiretto, preposizioni } from './frase';

export const BANK: Record<ConstructionId, ConstructionModule> = {
  congiuntivo_presente: congiuntivoPresente,
  congiuntivo_passato: congiuntivoPassato,
  congiuntivo_imperfetto: congiuntivoImperfetto,
  condizionale_presente: condizionalePresente,
  condizionale_passato: condizionalePassato,
  periodo_ipotetico_1: periodoIpotetico1,
  periodo_ipotetico_2: periodoIpotetico2,
  periodo_ipotetico_3: periodoIpotetico3,
  passato_prossimo_imperfetto: passatoProssimoImperfetto,
  trapassato_prossimo: trapassatoProssimo,
  futuro,
  gerundio,
  imperativo,
  pronomi_combinati: pronomiCombinati,
  ci_ne: ciNe,
  si_impersonale: siImpersonale,
  pronomi_relativi: pronomiRelativi,
  preposizioni,
  connettivi,
  discorso_indiretto: discorsoIndiretto,
};

export const BANK_EXERCISES: Exercise[] = Object.values(BANK).flatMap(m => m.exercises);
