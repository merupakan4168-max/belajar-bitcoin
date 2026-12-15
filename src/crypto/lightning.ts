// Pure TypeScript Lightning Network & Bitcoin Layer-2 Engine:
// Real SHA-256 HTLC preimage/paymentHash derivation, BOLT #2 1% channel reserve,
// BOLT #3 revocable commitment state & LN-Penalty breach detection,
// descending CLTV delta multi-hop routing, and L1 vs L2 block-space amortization.
// References: BOLT #2, BOLT #3, BOLT #4, BOLT #11, BIP 141, BIP 341

import { bytesToHex, sha256, utf8ToBytes } from './hash';

export const L1_AVG_SEGWIT_TX_VB = 141; // P2WPKH 1-in 2-out ~141 vB
export const LN_CHANNEL_OPEN_VB = 154; // P2WSH 2-of-2 funding tx ~154 vB
export const LN_COOP_CLOSE_VB = 138; // Cooperative closing tx ~138 vB
export const LN_TAPROOT_COOP_CLOSE_VB = 111; // Taproot MuSig2 key-path close ~111 vB
export const DEFAULT_CHANNEL_RESERVE_PCT = 0.01; // BOLT #2 1% reserve

export interface ChannelStateSnapshot {
  commitmentIndex: number;
  aliceSat: number;
  bobSat: number;
  revocationHashHex: string;
  lastAction: string;
}

export interface BreachEvaluation {
  cheater: 'Alice' | 'Bob';
  broadcastedIndex: number;
  latestIndex: number;
  isOldState: boolean;
  penaltyTriggered: boolean;
  sweptSat: number;
  honestParty: 'Alice' | 'Bob';
  summary: string;
}

export function deriveCommitmentRevocationHash(
  commitmentIndex: number,
  aliceSat: number,
  bobSat: number
): string {
  const digest = sha256(
    utf8ToBytes(`ln-bolt3-revoke:${commitmentIndex}:${aliceSat}:${bobSat}`)
  );
  return bytesToHex(digest);
}

export function evaluateChannelBreach(
  states: ChannelStateSnapshot[],
  broadcastIndex: number,
  cheater: 'Alice' | 'Bob'
): BreachEvaluation {
  const latest = states[states.length - 1];
  const broadcasted = states.find((s) => s.commitmentIndex === broadcastIndex) ?? latest;
  const honestParty = cheater === 'Alice' ? 'Bob' : 'Alice';

  if (broadcasted.commitmentIndex < latest.commitmentIndex) {
    const totalChannelSat = latest.aliceSat + latest.bobSat;
    return {
      cheater,
      broadcastedIndex: broadcasted.commitmentIndex,
      latestIndex: latest.commitmentIndex,
      isOldState: true,
      penaltyTriggered: true,
      sweptSat: totalChannelSat,
      honestParty,
      summary: `${cheater} mencoba menyiarkan Commitment #${broadcasted.commitmentIndex} yang sudah dicabut (padahal state terbaru #${latest.commitmentIndex}). Karena ${honestParty} / Watchtower memiliki revocation key #${broadcasted.commitmentIndex}, seluruh ${totalChannelSat.toLocaleString('id-ID')} satoshi disita lewat LN-Penalty sebelum masa tunda to_self_delay habis!`,
    };
  }

  return {
    cheater,
    broadcastedIndex: broadcasted.commitmentIndex,
    latestIndex: latest.commitmentIndex,
    isOldState: false,
    penaltyTriggered: false,
    sweptSat: 0,
    honestParty,
    summary: `State #${broadcasted.commitmentIndex} adalah Commitment terbaru (sah). Force-close diproses normal setelah menunggu jeda CSV to_self_delay.`,
  };
}

export interface HtlcHopSpec {
  hopIndex: number;
  from: string;
  to: string;
  amountSat: number;
  routingFeeSat: number;
  cltvExpiryHeight: number;
  cltvDelta: number;
}

export interface HtlcRouteResult {
  preimageSeed: string;
  preimageHex32: string;
  paymentHashHex32: string;
  hops: HtlcHopSpec[];
  totalRoutingFeeSat: number;
  totalSentByAliceSat: number;
  finalReceivedByDaveSat: number;
}

/**
 * Builds a real SHA-256 HTLC payment hash from a secret preimage and derives descending CLTV deltas
 * across Alice -> Bob -> Carol -> Dave so intermediate hops can never lose funds during claim.
 */
export function buildMultiHopHtlcRoute(
  preimageSeed: string,
  paymentAmountSat: number,
  currentBlockHeight: number,
  feePpm = 500
): HtlcRouteResult {
  const preimageBytes = sha256(utf8ToBytes(`preimage:${preimageSeed || 'satoshi-lightning'}`));
  const paymentHashBytes = sha256(preimageBytes);

  const safeAmount = Math.max(1000, Math.floor(paymentAmountSat));
  const carolFee = 1 + Math.floor((safeAmount * feePpm) / 1_000_000);
  const carolForward = safeAmount;
  const bobForward = carolForward + carolFee;
  const bobFee = 1 + Math.floor((bobForward * feePpm) / 1_000_000);
  const aliceSend = bobForward + bobFee;

  const delta3 = 40; // Carol -> Dave final CLTV delta
  const delta2 = 44; // Bob -> Carol delta
  const delta1 = 60; // Alice -> Bob delta

  const cltv3 = currentBlockHeight + delta3;
  const cltv2 = cltv3 + delta2;
  const cltv1 = cltv2 + delta1;

  const hops: HtlcHopSpec[] = [
    {
      hopIndex: 1,
      from: 'Alice',
      to: 'Bob',
      amountSat: aliceSend,
      routingFeeSat: bobFee,
      cltvExpiryHeight: cltv1,
      cltvDelta: delta1,
    },
    {
      hopIndex: 2,
      from: 'Bob',
      to: 'Carol',
      amountSat: bobForward,
      routingFeeSat: carolFee,
      cltvExpiryHeight: cltv2,
      cltvDelta: delta2,
    },
    {
      hopIndex: 3,
      from: 'Carol',
      to: 'Dave',
      amountSat: carolForward,
      routingFeeSat: 0,
      cltvExpiryHeight: cltv3,
      cltvDelta: delta3,
    },
  ];

  return {
    preimageSeed,
    preimageHex32: bytesToHex(preimageBytes),
    paymentHashHex32: bytesToHex(paymentHashBytes),
    hops,
    totalRoutingFeeSat: bobFee + carolFee,
    totalSentByAliceSat: aliceSend,
    finalReceivedByDaveSat: carolForward,
  };
}

export interface ScalingComparisonResult {
  offchainPayments: number;
  feeRateSatVb: number;
  useTaprootClose: boolean;
  onchainAllVbytes: number;
  onchainAllFeeSat: number;
  l2LifecycleVbytes: number;
  l2LifecycleFeeSat: number;
  vbytesSavedPercent: number;
  effectiveFeePerL2TxSat: number;
  l1BlocksNeededIfAllOnchain: number;
}

export function calculateL2ScalingAmortization(
  offchainPayments: number,
  feeRateSatVb: number,
  useTaprootClose = false
): ScalingComparisonResult {
  const n = Math.max(1, Math.floor(offchainPayments));
  const rate = Math.max(1, Math.floor(feeRateSatVb));
  const onchainAllVbytes = n * L1_AVG_SEGWIT_TX_VB;
  const onchainAllFeeSat = onchainAllVbytes * rate;

  const closeVb = useTaprootClose ? LN_TAPROOT_COOP_CLOSE_VB : LN_COOP_CLOSE_VB;
  const l2LifecycleVbytes = LN_CHANNEL_OPEN_VB + closeVb;
  const l2LifecycleFeeSat = l2LifecycleVbytes * rate;

  const vbytesSavedPercent =
    onchainAllVbytes > 0
      ? Math.max(0, ((onchainAllVbytes - l2LifecycleVbytes) / onchainAllVbytes) * 100)
      : 0;
  const effectiveFeePerL2TxSat = l2LifecycleFeeSat / n;
  const l1BlocksNeededIfAllOnchain = onchainAllVbytes / 1_000_000;

  return {
    offchainPayments: n,
    feeRateSatVb: rate,
    useTaprootClose,
    onchainAllVbytes,
    onchainAllFeeSat,
    l2LifecycleVbytes,
    l2LifecycleFeeSat,
    vbytesSavedPercent,
    effectiveFeePerL2TxSat,
    l1BlocksNeededIfAllOnchain,
  };
}
