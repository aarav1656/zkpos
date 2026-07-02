export const AUTHORITATIVE_CONTRACT =
  "CDGNPPPT4YSTUTZ4NFNKMWJXUEVHU5CPDR57EI644LBLKUQX2LOLYHTK";

export const RESERVE_HOLDER =
  "GBKY7FXTESEV6ON5FGMKOIB57OFFAXQT2BMBE2KEHYQPRAT4JQASNUJC";

export const RESERVE_TOKEN =
  "CCJZEZSWDJTBAVSPCNRWTDPB4DYHC22UW7D6TI65MX4CFTTD32LEHLFD";

export const ADVANCED_TXS = {
  deploy: "0c53e8967ff6a6334b34fd622460ca8fcac40c5231375c4411eba5c94ab40be5",
  registerA: "ad1de0c86ada35429326e72786d0c1e2ae73555b82c1b59b4145407f1c84c54b",
  registerB: "7909650e89250dc356aaaae354ed759bfd0a3dd231921014cc89910d4e6d9e82",
  registerC: "37adc527615f1c5efdbec771e2e2b41877dac95ecdfa74ef7da1f13db6b11d4a",
  registerD: "f2ba9d3518bdb559631ec3db73e9080857765d37957bfc197058cdd59e33d591",
  signedHonest: "cec46e6cfdba18d6bfefdb61633d017aa6a0be66ff38e90cae231f87ae6ee7ef",
  setReserveLegs: "b124a9c3bfde87442a7be394cd567047b5096f062d79334782d2f37f39684cd3",
  multiHonest: "f8631c7019f91980fc4411868f7832bb815bcf7bff5583f69074a39f0e85ac4a",
} as const;

export const RISK_EVIDENCE = {
  maxConcBps: 4000,
  minCollBps: 10500,
  scope: "Per-leaf concentration cap. Per-customer aggregation is not yet wired.",
  script: "scripts/testnet_risk_demo.sh",
};

export const REJECTIONS = {
  omission: {
    code: "Error #10",
    label: "RegisteredSetMismatch",
    reason:
      "A valid proof built with a filler key at customer C's slot fails the on-chain registered-key pin.",
  },
  replay: {
    code: "Error #14",
    label: "StaleEpoch",
    reason: "Reusing the same signed epoch is rejected before storage.",
  },
  badScale: {
    code: "Error #13",
    label: "BadReserveLeg",
    reason: "Non-1:1 reserve scales are rejected. The fixed contract supports same-unit aggregation only.",
  },
  riskWhale: {
    code: "No witness",
    label: "Concentration violation",
    reason:
      "A book with any leaf above the public concentration cap cannot satisfy risk_solvency constraints.",
  },
  undercollateralized: {
    code: "No witness",
    label: "Collateral floor violation",
    reason:
      "A book below the 105% collateralization public input cannot satisfy risk_solvency constraints.",
  },
} as const;
