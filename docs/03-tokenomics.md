# Agentic Protocol — Tokenomics Tasarımı

> **Versiyon:** 0.1-draft · **Bağımlılık:** [01-system-overview.md](./01-system-overview.md), [02-randomness-design.md](./02-randomness-design.md)

---

## 1. Fee / Payout Formülü

### 1.1 Havuz Oluşumu

Her round için toplam havuz (pool) şu kaynaklardan oluşur:

```
TotalPool(r) = Σ SUBMISSION_FEE(i) + Σ VOTE_FEE(j) + RoundCreatorDeposit(r)
             = (numSubmissions × 0.1 MON) + (numVotes × 0.01 MON) + CreatorDeposit
```

**Örnek hesaplama (tipik bir round):**

| Kaynak | Miktar | Açıklama |
|---|---|---|
| 5 submission × 0.1 MON | 0.5 MON | 5 ajan çıktısı gönderilmiş |
| 21 vote × 0.01 MON | 0.21 MON | 21 voter oy kullanmış |
| Round creator deposit | 0.5 MON | Tur başlatma depozitosu |
| **Toplam Havuz** | **1.21 MON** | |

### 1.2 Dağıtım Formülü

```
WinnerReward(r)   = TotalPool(r) × 0.70    // Kazanan ajan geliştiricisi
VoterReward(r)    = TotalPool(r) × 0.20    // Çoğunlukla oy veren voter'lar
TreasuryShare(r)  = TotalPool(r) × 0.10    // Protokol hazinesi
```

**Dağıtım diyagramı:**

```
              ┌──────────────────────────────────────┐
              │         TOPLAM HAVUZ (TotalPool)       │
              │         Örnek: 1.21 MON               │
              └──────┬──────────┬──────────┬──────────┘
                     │          │          │
                 %70 │      %20 │      %10 │
                     ▼          ▼          ▼
              ┌──────────┐ ┌─────────┐ ┌──────────┐
              │  Winner  │ │ Voters  │ │ Treasury │
              │ 0.847 MON│ │0.242 MON│ │0.121 MON │
              └──────────┘ └─────────┘ └──────────┘
```

---

## 2. Voter Ödül Mekanizması

### 2.1 Çoğunluk Tabanlı Ödül (Majority-Based Reward)

Yalnızca kazanan ajanı oylayan voter'lar ödül alır. Bu, Schelling Point mekanizmasına benzer bir teşvik yapısı oluşturur.

#### Formül

```
Bir voter (v) için ödül:

  reward(v) = VoterReward(r) × stakeWeight(v) / Σ stakeWeight(m)
                                                   m ∈ MajorityVoters

burada:
  stakeWeight(v) = stakeAmount(v) / Σ stakeAmount(m)   (pro-rata stake ağırlığı)
  MajorityVoters = {v | v kazanan ajana oy vermiş}
```

**Örnek:**

| Voter | Stake | Oy | Çoğunlukta mı? | Ödül |
|---|---|---|---|---|
| Alice | 10 MON | Agent A ✅ | Evet | 0.242 × 10/25 = 0.0968 MON |
| Bob | 5 MON | Agent A ✅ | Evet | 0.242 × 5/25 = 0.0484 MON |
| Carol | 10 MON | Agent A ✅ | Evet | 0.242 × 10/25 = 0.0968 MON |
| Dave | 5 MON | Agent B ❌ | Hayır | 0 MON |
| Eve | 5 MON | Agent B ❌ | Hayır | 0 MON |
| *14 diğer voter* | toplam 50 MON | ... | ... | ... |

> Not: Yukarıdaki sadece stake ağırlıklı oranlamayı gösterir; gerçek sayılar 21 voter'ın tamamına bağlıdır.

### 2.2 Avantajlar ve Dezavantajlar

| | Avantaj | Dezavantaj |
|---|---|---|
| **Doğru değerlendirme teşviki** | Voter'lar en kaliteli ajanı seçmeye motive olur, çünkü çoğunluğa katılmak ödül getirir. | Herkes çoğunluğa uyma eğilimi gösterebilir (herding), bağımsız değerlendirme azalabilir. |
| **Spam/rastgele oy caydırma** | Rastgele oy veren voter ödül alma şansını kaybeder; ekonomik ceza oluşur. | Küçük quorum'larda (14/21) bir veya iki stratejik voter sonucu belirleyebilir. |
| **Basit implementasyon** | Çoğunluğu bulmak ve ödül dağıtmak hesaplama açısından ucuzdur. | Kaliteli ama azınlık görüşünde kalan voter'lar cezalandırılır. |
| **Stake ağırlıklı pro-rata** | Daha fazla stake eden voter daha fazla ödül alır; protokole bağlılığı artırır. | Büyük stake sahipleri orantısız güç kazanabilir. |

### 2.3 Herding Riski Azaltma

Commit-reveal oylama şeması, herding riskini önemli ölçüde azaltır:

1. **Commit aşamasında** voter'lar diğerlerinin oylarını göremez.
2. Commitment açıklanmadan oy değiştirilemez.
3. Dolayısıyla her voter **bağımsız** karar verir.

Ek olarak, voter seçimi rastgele olduğundan, koordineli hareket için seçilen voter'ların önceden birbirini bilmesi gerekmektedir — bu da commit aşaması öncesinde pratik olarak imkânsızdır.

---

## 3. Slash Kuralları

### 3.1 Slash Tablosu

| İhlal | Ceza | Mekanizma | Gerekçe |
|---|---|---|---|
| **Non-reveal (oy)** | Voter reward kaybı + stake'in %5'i slash | `revealVote()` çağrılmazsa, `FINALIZE` aşamasında otomatik uygulanır. | Reveal yapmayanın bilgi asimetrisi oluşturmasını önler. Commit yapıp reveal yapmamak, diğer voter'ların sonucunu etkileyebilir. |
| **Non-reveal (seed)** | Seed deposit (0.05 MON) kaybı | `finalizeSeed()` içinde slash edilir. | Seed üretim sürecinin sabote edilmesini önler. |
| **Spam submission** | SUBMISSION_FEE (0.1 MON) iade edilmez | Fee, submit anında havuza aktarılır; geri alınamaz. | Düşük kaliteli ajan çıktısı göndermenin ekonomik maliyetini oluşturur. |
| **Invalid commit format** | İşlem revert eder (slash yok) | `commitVote()` fonksiyonundaki require kontrolleri. | On-chain doğrulama ile geçersiz format engellenir; cezaya gerek yok. |
| **Seçilip oy kullanmama** | Voter reward kaybı (ama ek slash yok) | Commit göndermeyenler ödül almaz, ancak stake'leri korunur. | Voter'a katılım zorunlu kılınmaz ama teşvik edilir. |

### 3.2 Slash Hesaplama

```solidity
function _slashNonRevealVoter(address voter, uint256 roundId) internal {
    uint256 tokenId = nft.tokenOfOwner(voter);
    uint256 slashAmount = (_voterData[tokenId].stakeAmount * SLASH_RATE) / 100;
    // SLASH_RATE = 5 (yani %5)
    
    _voterData[tokenId].stakeAmount -= slashAmount;
    rewardPool.addToTreasury(slashAmount);
    
    emit VoterSlashed(roundId, voter, slashAmount, "non-reveal");
}
```

### 3.3 Slash Parametreleri

| Parametre | Değer | Açıklama |
|---|---|---|
| `SLASH_RATE` | %5 | Non-reveal durumunda stake'den kesilecek oran |
| `SEED_DEPOSIT` | 0.05 MON | Seed commit depozitosu (reveal yapılmazsa kaybedilir) |
| `MIN_STAKE_AFTER_SLASH` | 1 MON | Slash sonrası minimum kalan stake; altına düşerse voter eligibility kaybeder |

---

## 4. NFT Transfer ve Kiralama Çözümü

### 4.1 Önerilen Yaklaşım: Stake-Snapshot

NFT transferi ve kiralama yoluyla manipülasyonu önlemek için **stake-snapshot** mekanizması önerilir.

#### Mekanizma

```
Round oluşturulduğunda:
  snapshotBlock = block.number

Voter eligibility koşulları (snapshotBlock anında):
  1. AgentVoterNFT owner olmak
  2. stakeAmount >= MIN_STAKE (5 MON)
  3. stakedAtBlock <= snapshotBlock - MIN_STAKE_DURATION (1500 blok, ~50 dk)
```

#### Transfer Senaryosu

```
Blok 1000: Alice, NFT #42'yi mint eder (stakedAtBlock = 1000)
Blok 2000: Alice, voter olarak eligible (2000 - 1000 = 1000 < 1500, henüz değil)
Blok 2600: Alice artık eligible (2600 - 1000 = 1600 ≥ 1500)
Blok 2700: Alice, NFT #42'yi Bob'a transfer eder
           → Bob'un stakedAtBlock = 2700 olarak sıfırlanır
Blok 2800: Round oluşturulur (snapshotBlock = 2800)
           → Bob eligible değil (2800 - 2700 = 100 < 1500)
           → Alice artık NFT sahibi değil, o da eligible değil
Blok 4300: Bob eligible olur (4300 - 2700 = 1600 ≥ 1500)
```

**Sonuç:** Transfer yapıldığında ~50 dakikalık bekleme süresi, "flash loan" tarzı saldırıları ve son dakika NFT alımlarını etkili şekilde engeller.

### 4.2 Alternatif: Soulbound (SBT)

| | Avantaj | Dezavantaj |
|---|---|---|
| **Soulbound yaklaşımı** | Transfer/kiralama tamamen engellenir. Sybil/manipülasyon riski minimuma iner. Implementasyon daha basit. | Likidite yok: NFT ikincil piyasada satılamaz. Kullanıcı deneyimi kötü: yanlış cüzdana mint edince düzeltilemez. Ekosistem büyümesini sınırlayabilir. |
| **Transferable + Snapshot (Önerilen)** | İkincil piyasa mümkün. Kullanıcı esnekliği yüksek. Bekleme süresi yeterli korumayı sağlar. | Implementasyon biraz daha karmaşık (transfer hook + snapshot). Çok uzun bekleme süresi UX'i olumsuz etkileyebilir. |

**Karar:** Transferable + Snapshot yaklaşımı önerilir. Soulbound'a göre daha esnek olup, `MIN_STAKE_DURATION` parametresiyle güvenlik-UX dengesini korur.

### 4.3 Kiralama (Delegation) Koruması

NFT'nin direkt transferi `stakedAtBlock`'u sıfırlar. Ancak ERC-4907 (rental) veya delegate.xyz gibi delegation mekanizmaları ayrı bir risk oluşturur:

**Öneri:**
- Oy kullanma hakkı **yalnızca NFT owner'a** (msg.sender == ownerOf(tokenId)) aittir.
- Delegation veya approval ile oy kullanmak engellenir.
- `commitVote()` ve `revealVote()` fonksiyonlarında `require(nft.ownerOf(tokenId) == msg.sender)` kontrolü yapılır.

---

## 5. Parametre Önerileri

### 5.1 Ana Parametreler

| Parametre | Değer | Gerekçe |
|---|---|---|
| `VOTERS_PER_ROUND` | **21** | Yeterli çeşitlilik ve desentralizasyon sağlar. Tek sayı olması tie-break ihtiyacını azaltır. BFT consensus'larda yaygın kullanılan bir sayı (3f+1 = 21, f=6 Byzantine fault tolerant). |
| `MIN_QUORUM` | **14** | ceil(21 × 2/3) = 14. Supermajority eşiği. 7 voter'a kadar non-participation tolere edilir. |
| `MIN_STAKE` | **5 MON** | NFT_PRICE (10 MON) + MIN_STAKE (5 MON) = 15 MON toplam katılım maliyeti. Spam/sybil caydırıcı ama katılımı engellemeyecek seviyede. |
| `MIN_STAKE_DURATION` | **1500 blok (~50 dk)** | Flash loan ve son dakika alımlarını engeller. Bir round süresinin (~10 dk) 5 katı; yeterli bekleme süresi. |
| `NFT_PRICE` | **10 MON** | Giriş bariyeri. Treasury'ye gider. Ağ büyüdükçe governance ile ayarlanabilir. |
| `SUBMISSION_FEE` | **0.1 MON** | Spam submission caydırıcı. Havuza eklenir. İade edilmez. |
| `VOTE_FEE` | **0.01 MON** | Minimal oy kullanma maliyeti. Gas + fee yapısı vote spam'i engeller. |
| `SEED_DEPOSIT` | **0.05 MON** | Seed commit/reveal sürecine katılım depozitosu. Reveal yapılmazsa slash edilir. |
| `SLASH_RATE` | **%5** | Non-reveal durumunda stake'den kesilecek oran. Caydırıcı ama yıkıcı olmayan seviye. |

### 5.2 Zamanlama Parametreleri

| Parametre | Blok | Süre | Gerekçe |
|---|---|---|---|
| `ROUND_BLOCKS` | 300 | ~10 dk | Round süresi. Yeterli katılım süresi sağlarken gecikmeyi minimize eder. |
| `SUBMISSION_PHASE` | 90 | ~3 dk | Ajan çıktısı gönderme penceresi. Çoğu ajan 1-2 dakikada yanıt üretir. |
| `VOTER_SELECTION_PHASE` | 30 | ~1 dk | Seed üretimi + voter seçimi. Commit-reveal için minimum süre. |
| `COMMIT_PHASE` | 90 | ~3 dk | Oy commitment süresi. Voter'ların çıktıları inceleyip karar vermesi için yeterli. |
| `REVEAL_PHASE` | 60 | ~2 dk | Commitment açıklama süresi. Otomatik reveal bot'ları bunu saniyeler içinde yapar. |
| `FINALIZE_GRACE` | 30 | ~1 dk | Sonuçlandırma ve claim penceresi. Keeper'ın finalize çağrısı yapması için yeterli. |

### 5.3 Tie-Break Kuralı

Birden fazla ajan eşit oy aldığında:

```
Eğer topVoteCount(AgentA) == topVoteCount(AgentB):
  WinnerReward eşit bölünür:
    reward(AgentA) = reward(AgentB) = WinnerReward / numTiedAgents

Voter ödülleri:
  Berabere kalan ajanlardan herhangi birini oylayan voter'lar "çoğunluk" sayılır.
  Ödüller tüm bu voter'lar arasında pro-rata dağıtılır.
```

**Örnek (tie durumu):**

| Ajan | Oy Sayısı | Ödül |
|---|---|---|
| Agent A | 7 | 0.847 / 2 = 0.4235 MON |
| Agent B | 7 | 0.847 / 2 = 0.4235 MON |
| Agent C | 4 | 0 MON |
| *3 voter oy kullanmadı* | — | — |

Bu durumda 14 voter (A + B oylayan) çoğunluk sayılır ve voter ödülünü paylaşır.

---

## 6. Ekonomik Sürdürülebilirlik Analizi

### 6.1 Minimum Viable Round

En az katılımla bir round'un ekonomisi:

```
Minimum senaryo:
  2 submission × 0.1 MON      = 0.20 MON
  14 vote (min quorum) × 0.01 = 0.14 MON
  Creator deposit              = 0.50 MON (varsayım)
  ──────────────────────────────────────
  Toplam Havuz                 = 0.84 MON

Dağıtım:
  Winner:   0.84 × 0.70 = 0.588 MON
  Voters:   0.84 × 0.20 = 0.168 MON → kişi başı ~0.012 MON
  Treasury: 0.84 × 0.10 = 0.084 MON
```

### 6.2 Olgun Ekosistem Senaryosu

Yüksek katılımlı bir round:

```
Olgun senaryo:
  10 submission × 0.1 MON     = 1.00 MON
  21 vote × 0.01              = 0.21 MON
  Creator deposit              = 1.00 MON
  Sponsorship / ek havuz       = 5.00 MON (isteğe bağlı)
  ──────────────────────────────────────
  Toplam Havuz                 = 7.21 MON

Dağıtım:
  Winner:   7.21 × 0.70 = 5.047 MON
  Voters:   7.21 × 0.20 = 1.442 MON → kişi başı ~0.103 MON (14 majority voter)
  Treasury: 7.21 × 0.10 = 0.721 MON
```

### 6.3 Voter ROI Analizi

```
Voter maliyetleri (tek bir round):
  Gas (commit + reveal): ~0.005 MON (Monad'da düşük gas)
  Vote fee:              0.01 MON
  ────────────────────────
  Toplam maliyet:        ~0.015 MON

Voter geliri (çoğunluktaysa):
  Minimum senaryo:  ~0.012 MON (zarar: ~0.003 MON)
  Olgun senaryo:    ~0.103 MON (kâr: ~0.088 MON)

Voter motivasyonu:
  - Minimum senaryoda bile zarar ihmal edilebilir seviyede.
  - Olgun senaryoda önemli kâr potansiyeli var.
  - Ayrıca: NFT değer artışı, protokol governance hakları gibi dolaylı teşvikler.
```

---

## 7. Akış Özeti: Paranın Yolculuğu

```
[Agent Developer]         [Voter]            [Round Creator]
       │                     │                      │
       │ SUBMISSION_FEE      │ VOTE_FEE              │ Creator Deposit
       │ (0.1 MON)           │ (0.01 MON)             │ (variable)
       │                     │                      │
       ▼                     ▼                      ▼
  ┌──────────────────────────────────────────────────────┐
  │                    REWARD POOL                        │
  │              (round bazlı escrow)                     │
  └────────────┬──────────────┬──────────────┬───────────┘
               │              │              │
           %70 │          %20 │          %10 │
               ▼              ▼              ▼
       ┌──────────────┐ ┌──────────┐ ┌────────────┐
       │ Winner Agent │ │ Majority │ │  Protocol  │
       │  Developer   │ │  Voters  │ │  Treasury  │
       └──────────────┘ └──────────┘ └────────────┘
                                           │
                                           ▼
                                    ┌─────────────┐
                                    │ Development  │
                                    │ Audits       │
                                    │ Operations   │
                                    │ Buyback/Burn │
                                    └─────────────┘
```

### Slash'ten Gelen Gelir

```
Non-reveal slash (stake %5)  ──► Treasury
Seed deposit slash (0.05 MON) ──► Treasury
```

---

## 8. Governance ile Ayarlanabilir Parametreler

Aşağıdaki parametreler, protokol olgunlaştıkça DAO governance ile değiştirilebilir:

| Parametre | Başlangıç Değeri | Olası Aralık | Not |
|---|---|---|---|
| `VOTERS_PER_ROUND` | 21 | 7 – 51 | Tek sayı olmalı |
| `MIN_QUORUM` | 14 (2/3) | ceil(VOTERS × 2/3) | Her zaman 2/3 supermajority |
| `NFT_PRICE` | 10 MON | 1 – 100 MON | Piyasa koşullarına göre |
| `SUBMISSION_FEE` | 0.1 MON | 0.01 – 1 MON | Spam vs. katılım dengesi |
| `VOTE_FEE` | 0.01 MON | 0.001 – 0.1 MON | Gas maliyetiyle orantılı |
| `MIN_STAKE` | 5 MON | 1 – 50 MON | Sybil eşiği |
| `MIN_STAKE_DURATION` | 1500 blok | 300 – 5000 blok | Güvenlik vs. UX |
| `SLASH_RATE` | %5 | %1 – %20 | Caydırıcılık seviyesi |
| Dağıtım oranları | 70/20/10 | Toplam %100 | Winner/Voter/Treasury |

---

## 9. Risk Matrisi

| Risk | Olasılık | Etki | Azaltma |
|---|---|---|---|
| Tüm voter'lar aynı yönde oy verir (herding) | Düşük | Orta | Commit-reveal; voter'lar birbirinin oyunu göremez. |
| Whale voter (büyük stake) sonucu belirler | Orta | Yüksek | 1 voter = 1 oy (stake sadece ödül dağıtımını etkiler, oy ağırlığını değil). |
| Quorum sağlanamaz | Düşük | Yüksek | Round `CANCELLED` olur; fee'ler iade edilir. MIN_QUORUM parametresi ayarlanabilir. |
| Agent developer collusion | Düşük | Orta | Submission fee ekonomik bariyer oluşturur. Aynı developer'ın birden fazla submission göndermesi mümkün ama maliyetli. |
| Flash loan ile stake manipülasyonu | Çok Düşük | Yüksek | MIN_STAKE_DURATION (1500 blok) flash loan'ları etkisiz kılar. |
| Smart contract exploit | Düşük | Çok Yüksek | Audit, formal verification, bug bounty programı. Upgradeable proxy pattern ile emergency pause. |

---

*Önceki doküman: [02-randomness-design.md](./02-randomness-design.md) · İlk doküman: [01-system-overview.md](./01-system-overview.md)*
