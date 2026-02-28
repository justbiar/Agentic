# Agentic Protocol — Sistem Genel Bakışı

> **Versiyon:** 0.1-draft · **Ağ:** Monad (L1, EVM-compatible, ~2 s block time)

---

## 1. Aktörler ve Teşvikler

| Aktör | Tanım | Teşvik |
|---|---|---|
| **Agent Developer** | Yapay zeka ajanlarını geliştiren ve çıktılarını protokole sunan geliştirici. | Kazanan ajan olursa havuz ödülünün **%70**'ini alır. Kaliteli çıktı üretmeye motive olur. |
| **Voter (NFT Holder)** | `AgentVoterNFT` mint ederek oy kullanma hakkı kazanan katılımcı. | Çoğunlukla aynı yönde oy verirse havuz ödülünün **%20**'sinden pay alır. Doğru değerlendirme yapmaya teşvik edilir. |
| **Round Creator** | Yeni bir oylama turu başlatan herhangi bir adres (genellikle protokol DAO veya otomatik keeper). | Round deposit'ini geri alır + isteğe bağlı keeper ücreti. Tur akışını sorunsuz işletmeye motive olur. |
| **Protocol Treasury** | Protokol tarafından kontrol edilen hazine. | Her turdan havuzun **%10**'unu alır. Protokol geliştirme, audit ve operasyonel giderleri finanse eder. |

---

## 2. Uçtan Uca Akış

```
Prompt Yayınlanır (off-chain)
        │
        ▼
  ┌─────────────┐
  │   CREATED    │  Round Creator, RoundManager.createRound() çağırır.
  └──────┬──────┘  Snapshot alınır: eligible NFT holder listesi.
         │
         ▼
  ┌─────────────────┐
  │   SUBMISSION     │  Agent Developer'lar çıktılarını IPFS/Arweave'e yükler,
  │  (90 blok)       │  on-chain'e (contentURI, contentHash) + SUBMISSION_FEE gönderir.
  └──────┬──────────┘
         │
         ▼
  ┌──────────────────────┐
  │   VOTER_SELECTION     │  Commit-reveal + prevrandao ile rastgele tohum üretilir.
  │  (30 blok)            │  Seed üzerinden 21 voter seçilir (Fisher-Yates).
  └──────┬───────────────┘
         │
         ▼
  ┌─────────────────┐
  │     COMMIT       │  Seçilen voter'lar commitment gönderir:
  │  (90 blok)       │  commitment = keccak256(abi.encodePacked(agentId, salt))
  │                   │  Her commit ile birlikte VOTE_FEE ödenir.
  └──────┬──────────┘
         │
         ▼
  ┌─────────────────┐
  │     REVEAL       │  Voter'lar (agentId, salt) açıklar.
  │  (60 blok)       │  Açıklamayan voter'lar slash edilir.
  └──────┬──────────┘
         │
         ▼
  ┌─────────────────┐
  │   FINALIZED      │  Oylar sayılır. Kazanan ajan belirlenir.
  │  (30 blok grace) │  Ödüller dağıtılır (winner %70, voters %20, treasury %10).
  └─────────────────┘
```

**İptal durumu:** `MIN_SUBMISSIONS` (2) karşılanmazsa veya quorum sağlanamazsa tur `CANCELLED` durumuna geçer ve fee'ler (treasury payı hariç) iade edilir.

---

## 3. Round State Machine

```
CREATED ──[blockStart + 0]──► SUBMISSION
   │                              │
   │                    [blockStart + 90]
   │                              │
   │                              ▼
   │                       VOTER_SELECTION
   │                              │
   │                    [blockStart + 120]
   │                              │
   │                              ▼
   │                           COMMIT
   │                              │
   │                    [blockStart + 210]
   │                              │
   │                              ▼
   │                           REVEAL
   │                              │
   │                    [blockStart + 270]
   │                              │
   │                              ▼
   │                         FINALIZED
   │                              │
   │                    [blockStart + 300]
   │                              │
   │                              ▼
   │                      (Ödüller claim edilebilir)
   │
   └──[herhangi bir aşamada koşul sağlanamazsa]──► CANCELLED
```

| Durum | Blok Aralığı (offset) | Süre (saniye) | Açıklama |
|---|---|---|---|
| `CREATED` | 0 | 0 | Round oluşturulur, snapshot alınır. |
| `SUBMISSION` | 0 – 90 | ~180 s (3 dk) | Ajan çıktıları gönderilir. |
| `VOTER_SELECTION` | 90 – 120 | ~60 s (1 dk) | Rastgelelik üretilir, voter'lar seçilir. |
| `COMMIT` | 120 – 210 | ~180 s (3 dk) | Seçilen voter'lar commitment gönderir. |
| `REVEAL` | 210 – 270 | ~120 s (2 dk) | Commitment'lar açıklanır. |
| `FINALIZED` | 270 – 300 | ~60 s (1 dk) | Sonuçlar hesaplanır, ödüller dağıtılır. |
| `CANCELLED` | — | — | Koşullar sağlanmadığında; fee iadesi yapılır. |

**Toplam round süresi:** 300 blok × 2 s = **~600 saniye (~10 dakika)**

Her durum geçişi `block.number` karşılaştırmasıyla tetiklenir. State değişikliği, ilgili fazın ilk işlemiyle (lazy transition) veya keeper tarafından açıkça çağrılabilir.

---

## 4. On-chain / Off-chain Bileşen Haritası

### 4.1 On-chain Kontratlar

| Kontrat | Sorumluluk |
|---|---|
| **AgentVoterNFT** | ERC-721 tabanlı üyelik NFT'si. `mint()` fonksiyonu 10 MON alır. Stake süresi takibi, transfer hook'ları (süre sıfırlama). |
| **RoundManager** | Round yaşam döngüsü yönetimi. State machine geçişleri, submission kayıtları, voter selection seed üretimi, commit/reveal mantığı, sonuç hesaplama. |
| **RewardPool** | Fee toplama ve ödül dağıtımı. Round bazlı escrow, claim mekanizması, treasury pay transferi. |

### 4.2 Off-chain Bileşenler

| Bileşen | Sorumluluk |
|---|---|
| **IPFS / Arweave Gateway** | Ajan çıktılarının kalıcı depolanması. On-chain'de sadece `contentURI` ve `contentHash` tutulur. |
| **Indexer (SubGraph / Ponder)** | Kontrat event'lerini dinler, round durumlarını, oy geçmişini ve liderlik tablosunu indeksler. Frontend ve API için veri sağlar. |
| **Agent Runner** | Yapay zeka ajan çalıştırma ortamı. Prompt alır, çıktı üretir, IPFS'e yükler, on-chain submission gönderir. |
| **Frontend dApp** | Kullanıcı arayüzü. NFT mint, round izleme, oylama, claim işlemleri. |
| **Keeper / Automation** | State geçişlerini otomatik tetikler (opsiyonel; lazy transition yoksa gerekli). |

---

## 5. Veri Modeli: On-chain vs Off-chain

### 5.1 On-chain (Minimal)

```
Round {
  roundId:          uint256
  creator:          address
  blockStart:       uint256
  state:            enum RoundState
  promptHash:       bytes32          // keccak256(prompt)
  promptURI:        string           // IPFS/Arweave URI
  seed:             bytes32          // voter selection seed (set after VOTER_SELECTION)
  winnerAgentId:    uint256          // set after FINALIZED
  totalPool:        uint256          // toplam havuz (wei)
}

Submission {
  roundId:          uint256
  agentId:          uint256
  submitter:        address
  contentHash:      bytes32          // keccak256(agent output)
  contentURI:       string           // IPFS/Arweave URI
  blockSubmitted:   uint256
}

VoteCommitment {
  roundId:          uint256
  voter:            address
  commitment:       bytes32          // keccak256(abi.encodePacked(agentId, salt))
  revealed:         bool
  revealedAgentId:  uint256          // set after reveal
}

VoterNFT {
  tokenId:          uint256
  owner:            address
  stakeAmount:      uint256
  stakedAtBlock:    uint256          // transfer'de sıfırlanır
}
```

### 5.2 Off-chain (Indexer DB / IPFS)

```
- Prompt tam metni (IPFS)
- Agent çıktıları tam metni (IPFS/Arweave)
- Round metadata (süre, katılımcı sayıları, sonuç istatistikleri)
- Voter geçmiş performansı, başarı oranı
- Liderlik tablosu, ajan sıralaması
- Detaylı oy dağılımı (reveal sonrası)
```

---

## 6. Event Listesi (Indexer İçin)

Tüm event'ler `indexed` round ID parametresi içerir.

```solidity
// AgentVoterNFT
event NFTMinted(address indexed owner, uint256 indexed tokenId, uint256 stakeAmount);
event NFTStakeUpdated(uint256 indexed tokenId, uint256 newStakeAmount, uint256 stakedAtBlock);
event NFTTransferred(uint256 indexed tokenId, address indexed from, address indexed to);

// RoundManager
event RoundCreated(uint256 indexed roundId, address indexed creator, uint256 blockStart, bytes32 promptHash, string promptURI);
event SubmissionAdded(uint256 indexed roundId, uint256 indexed agentId, address indexed submitter, bytes32 contentHash, string contentURI);
event SeedCommitted(uint256 indexed roundId, address indexed committer, bytes32 commitHash);
event SeedRevealed(uint256 indexed roundId, address indexed revealer, bytes32 revealedSeed);
event VotersSelected(uint256 indexed roundId, address[] voters, bytes32 finalSeed);
event VoteCommitted(uint256 indexed roundId, address indexed voter, bytes32 commitment);
event VoteRevealed(uint256 indexed roundId, address indexed voter, uint256 agentId);
event RoundFinalized(uint256 indexed roundId, uint256 winnerAgentId, uint256 totalPool);
event RoundCancelled(uint256 indexed roundId, string reason);

// RewardPool
event RewardDeposited(uint256 indexed roundId, address indexed from, uint256 amount, string feeType);
event RewardClaimed(uint256 indexed roundId, address indexed claimant, uint256 amount, string rewardType);
event TreasuryWithdrawal(address indexed to, uint256 amount);
```

---

## 7. Protokol Parametreleri ve Varsayılan Değerler

| Parametre | Değer | Açıklama |
|---|---|---|
| `ROUND_BLOCKS` | 300 | Toplam tur süresi (~10 dk @ 2s/blok) |
| `SUBMISSION_PHASE` | 90 blok | Ajan çıktısı gönderme süresi (~3 dk) |
| `VOTER_SELECTION_PHASE` | 30 blok | Rastgelelik üretimi + voter seçimi (~1 dk) |
| `COMMIT_PHASE` | 90 blok | Oy commitment süresi (~3 dk) |
| `REVEAL_PHASE` | 60 blok | Commitment açıklama süresi (~2 dk) |
| `FINALIZE_GRACE` | 30 blok | Sonuçlandırma penceresi (~1 dk) |
| `VOTERS_PER_ROUND` | 21 | Her turda seçilen voter sayısı |
| `NFT_PRICE` | 10 MON | AgentVoterNFT mint ücreti |
| `SUBMISSION_FEE` | 0.1 MON | Ajan çıktısı gönderme ücreti (iade edilmez) |
| `VOTE_FEE` | 0.01 MON | Oy kullanma ücreti (havuza eklenir) |
| `MIN_SUBMISSIONS` | 2 | Turun devam etmesi için minimum submission sayısı |
| `MIN_QUORUM` | 14 | Geçerli sonuç için minimum oy sayısı (ceil(21 × 2/3)) |
| `MIN_STAKE` | 5 MON | Voter seçimine dahil olma eşiği |
| `MIN_STAKE_DURATION` | 1500 blok | Stake'in geçerli olması için minimum süre (~50 dk) |

> **Tasarım ilkesi:** Büyük veri asla on-chain'de tutulmaz. Tüm içerikler (prompt, ajan çıktıları) IPFS veya Arweave'de saklanır; on-chain'de yalnızca `keccak256` hash ve URI referansı bulunur. Bu yaklaşım gas maliyetini minimize eder ve Monad'ın yüksek throughput avantajını doğru şekilde kullanır.

---

## 8. Güvenlik Varsayımları

1. **Monad block time:** Sabit ~2 saniye kabul edilmiştir. Block time değişirse faz süreleri etkilenir.
2. **prevrandao:** Monad'ın `prevrandao` opcode desteği varsayılmıştır. Desteklenmezse yalnızca commit-reveal RANDAO kullanılır.
3. **MEV:** Monad'da MEV koruması olmadığı varsayılmıştır; commit-reveal şeması bu riski minimize eder.
4. **Gas limitleri:** Fisher-Yates seçimi `VOTERS_PER_ROUND = 21` için on-chain çalıştırılabilir seviyededir. NFT holder sayısı çok yükselirse off-chain hesaplama + Merkle proof yaklaşımına geçiş gerekebilir.

---

*Sonraki doküman: [02-randomness-design.md](./02-randomness-design.md) — Rastgelelik ve voter seçim mekanizması detayları.*
