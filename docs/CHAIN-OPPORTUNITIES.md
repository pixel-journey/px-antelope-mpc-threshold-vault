---
doc_type: explanation
tier: 1
last_verified: 2026-12-16
chain_versions: antelope-2026
---

# What an agent can do on each Antelope network

An agent that can propose a transfer on one Antelope chain can propose the same shape on the others. The account name, the permission tree, and the 65-byte signature format stay the same. Only the chain id, the system token symbol and precision, and the public endpoints change.

The policy gate still defaults to two lab testnets. Operators may opt into additional testnets. Mainnets stay refused for any automatic push.

## Default and opt-in gates

**Callable on the default gate:** `wax-testnet-tip`, `treasury-tip`, `jungle-tip`, `peer-tip` → allow + recoverable lab `SIG_K1_` (proposal id, not a node digest).

**Callable with operator opt-in:** `telos-testnet-tip`, `xpr-testnet-tip` via `runStrategyWithPolicy(..., { extraLabChainIds })` → allow + lab `SIG_K1_`.

**Optional lab HTTP:** `fetchLabChainInfo` / `pushLabTransaction` only with `enableNetwork` and (for push) the full readiness checklist. These are not MCP tools. See [PUSH.md](PUSH.md).

Machine-readable playbooks live in [src/playbooks.ts](../src/playbooks.ts). Strategies live in [STRATEGIES.md](STRATEGIES.md).

## WAX

| Action | Contract | Default gate |
| --- | --- | --- |
| Transfer WAX | `eosio.token` | Lab: allow · Mainnet: refuse |
| AtomicAssets transfer / mint / burn | `atomicassets` | Refuse until a dedicated allow-list |
| Stake / unstake / powerup | `eosio` | Refuse (skills/playbooks only) |
| DEX swap shape | Alcor | Refuse (playbook row only) |
| `orng.wax` | WAX only | Public RNG — never an MPC nonce |

WAX powerup uses 8-decimal amounts. Agents that build an unsigned payload must use the correct precision; the lab gate counts 4-decimal units.

## Vaulta (EOS) / Jungle 4

| Action | Contract | Default gate |
| --- | --- | --- |
| Transfer A | `eosio.token` or `core.vaulta` | Jungle: allow · Vaulta mainnet: refuse |
| buyram / delegatebw / powerup | `eosio` | Refuse |
| setcode | `eosio` | Blocked by name |
| eosio.msig::propose | `eosio.msig` | Refuse (separate msig lab) |

Jungle 4 is the source of the published digest vector in `testdata/vectors.json`. On Vaulta mainnet, agents must distinguish `core.vaulta::transfer` for `$A` from legacy `eosio.token` paths.

## Telos

| Action | Default gate |
| --- | --- |
| Transfer TLOS on **testnet** | Refuse by default; **allow + lab sig** with `extraLabChainIds: [telosTestnet]` |
| Transfer TLOS on **mainnet** | Always refuse |
| Quantum Testnet (PQ experiments) | Not in this gate |

Telos uses staking-based resource allocation. Some dApps sponsor user CPU/NET; an agent must not assume free resources without the provider path.

## XPR Network (Proton)

| Action | Default gate |
| --- | --- |
| Transfer XPR on **testnet** | Refuse by default; **allow + lab sig** with `extraLabChainIds: [xprTestnet]` |
| Transfer XPR on **mainnet** | Always refuse |

XPR keeps a near-zero-gas user experience with network-delegated CPU/NET. RAM remains the scarce paid resource.

## UX Network

Transfer UX mainnet: refuse. No testnet row in the default catalog yet.

## Alcor Bridge and cross-chain onboarding

Alcor now offers a bridge that accepts simple transfers (and in some cases memo-based sends) from a dozen external chains. An agent can:

- Read the Alcor OpenAPI to discover current bridge contracts and memo formats.
- Build an unsigned `eosio.token::transfer` (or the chain’s system token) with the documented bridge memo.
- Hand the payload to a human via ESR for signing.

This course does **not** encode specific bridge memos or claim that a transfer settles on the destination chain. Settlement is an application-level concern. Always dry-run with `compute_transaction` and verify the receiving contract before a human signs.

## Shared vs chain-specific

| Shared Antelope | Often chain-specific |
| --- | --- |
| Account names, `updateauth`, `linkauth` | RAM/CPU model and powerup decimals |
| ECDSA K1/R1 authorities | `orng.wax` (WAX only) |
| `sig_digest = SHA-256(chain_id ‖ packed_tx ‖ cfd_hash)` | AtomicAssets deployment names |
| `eosio.token::transfer` shape | Alcor / bridge contracts and memo formats |

## Cross-chain and multi-footprint

| Family | Digest idea | This course |
| --- | --- | --- |
| Antelope | `SHA-256(chain_id ‖ packed_tx ‖ cfd_hash)` | Locked |
| Ethereum | RLP + chain id | Not produced |
| Bitcoin Taproot | Schnorr / FROST | Named only |

Replay protection comes from the chain id inside the Antelope digest. Lab strategies use different proposal ids per strategy and chain.

**Hybrid custody:** place an MPC (or lab) key on `active` and a cold 2-of-3 on `owner`. See [ARCHITECTURE.md](../ARCHITECTURE.md).

**Always human:** `updateauth`, `linkauth`, `setcode`, over-cap transfers, mint/burn without a dedicated policy, and free-typed recipient names.

## What the agent must still not do

- Trust a digest someone else hashed
- Use a tx id, block id, or `orng.wax` output as a nonce
- Hold the only share
- Call permission- or code-changing actions from the agent path
- Skip the gate because the model sounds sure
- Fire `push_transaction` from the model

See [NETWORKS.md](NETWORKS.md) for chain ids and endpoints, [skills/antelope-alcor-defi](../skills/antelope-alcor-defi/SKILL.md) for AMM safety rules, and [skills/antelope-powerup-and-resources](../skills/antelope-powerup-and-resources/SKILL.md) for resource models.
