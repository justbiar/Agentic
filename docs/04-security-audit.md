# Agentic Protocol — Güvenlik Denetimi ve Tehdit Modeli

> **Versiyon:** 0.1-draft · **Bağımlılık:** [01-system-overview.md](./01-system-overview.md), [02-randomness-design.md](./02-randomness-design.md), [03-tokenomics.md](./03-tokenomics.md)
> **Ağ:** Monad (L1, EVM-compatible, ~2 s block time)
> **Denetim kapsamı:** AgentVoterNFT, RoundManager, RewardPool kontratları ve bunların etkileşim yüzeyleri.

---

## 1. Tehdit Modeli — Saldırgan Profilleri

### 1.1 Saldırgan Profil Matrisi

| # | Saldırgan Tipi | Motivasyon | Kaynak Düzeyi | Hedef Kontrat | Birincil Saldırı Vektörü |
|---|---|---|---|---|---|
| A | **Malicious Agent Developer** | Haksız ödül kazanımı | Düşük-Orta (birden fazla cüzdan, ajan çıktısı üretme altyapısı) | RoundManager | Çöp submission gönderme, kendi ajanına organize oy yönlendirme, aynı round'a birden fazla ajan sunma |
| B | **Voter Cartel** | Ödül havuzunu sürekli ele geçirme | Orta-Yüksek (birden fazla NFT, koordinasyon altyapısı) | RoundManager, AgentVoterNFT | Her turda belirli bir ajana koordineli oy verme, off-chain anlaşmalarla oy ticareti |
| C | **Validator / Block Proposer** | Voter seçimini manipüle etme | Yüksek (blok üretim gücü) | RoundManager (seed finalizasyonu) | `prevrandao` manipülasyonu, transaction ordering, block withholding |
| D | **Sybil Attacker** | Voter havuzunu domine etme | Yüksek (sermaye) | AgentVoterNFT | Çok sayıda NFT mint ederek seçilme olasılığını artırma |
| E | **Griefing Attacker** | Protokol işleyişini sabote etme | Düşük (kâr amacı yok) | RoundManager | Commit edip reveal etmeme, geçersiz submission gönderme, round'ları iptal ettirme |
| F | **External (MEV / Front-runner)** | Transaction'lardan değer çıkarma | Orta-Yüksek (MEV bot altyapısı) | RoundManager (reveal TX'leri) | Vote reveal front-running, submission sıralama manipülasyonu |

### 1.2 Detaylı Saldırgan Analizleri

#### A — Malicious Agent Developer

```
Saldırı Yüzeyi:
├── submitOutput() — çöp/plagiarize edilmiş içerik gönderme
├── Birden fazla cüzdan ile aynı round'a birden fazla submission
├── Voter'larla off-chain anlaşma (rüşvet)
└── Kendi NFT'leri ile voter havuzuna sızma + kendi ajanına oy verme

Mevcut Savunmalar:
├── SUBMISSION_FEE (0.1 MON) — spam caydırıcı
├── Content hash (keccak256) — plagiarism tespiti (off-chain)
└── Commit-reveal — oy koordinasyonu zorlaştırma

Eksik Savunmalar:
├── Aynı adresin birden fazla submission göndermesi engellenmemiş olabilir
├── İçerik kalite kontrolü yok (off-chain bağımlılık)
└── Agent developer ile voter arasında bağlantı tespiti yok
```

#### B — Voter Cartel

```
Saldırı Senaryosu:
  1. 5-7 kişilik bir grup, her biri birden fazla NFT mint eder
  2. MIN_STAKE_DURATION beklerler
  3. Off-chain kanalda (Discord, Telegram) hangi ajana oy vereceklerini koordine ederler
  4. Commit-reveal şemasına rağmen, önceden anlaşılmış stratejiye göre oy verirler
  5. Her turda çoğunluğu oluşturup voter ödülünü sürekli toplarlar

Etki:
  - Kalite değerlendirmesi bypass edilir
  - Dürüst voter'lar ödül alamaz
  - Protokolün meritokratik yapısı bozulur

Zorluk:
  - 21 voter'dan 14'ünü (quorum) kontrol etmek gerekir
  - Her biri 15 MON (NFT + stake) maliyetle → 14 × 15 = 210 MON minimum
  - Seçilme rastgele; 14/21 garantisi yok → çok daha fazla NFT gerekir
```

#### C — Validator / Block Proposer

```
Saldırı Yüzeyi:
├── prevrandao değerini 1-bit manipüle edebilir (proposer advantage)
├── finalizeSeed() TX'inin hangi blokta dahil edileceğini kontrol edebilir
├── Transaction ordering: reveal TX'lerini yeniden sıralayabilir
└── Block withholding: istenmeyen seed sonucunda bloğu yayınlamayı reddetme

Mevcut Savunmalar:
├── Hybrid seed: prevrandao tek başına belirleyici değil
├── XOR(reveals) + prevrandao + roundId karışımı
└── En az 1 honest reveal, seed'i unpredictable yapar

Risk Değerlendirmesi:
  - Monad'da proposer rotation mekanizması bilinmiyor
  - Tek bir proposer'ın ardışık blokları üretme olasılığı düşük
  - Ancak staking power yoğunlaşması durumunda risk artar
```

#### D — Sybil Attacker

```
Ekonomik Analiz:
  m adet NFT mint etmenin maliyeti:
    Cost(m) = m × (NFT_PRICE + MIN_STAKE) = m × 15 MON

  Seçilme olasılığı (n toplam eligible holder):
    P(en az 1 NFT seçilir) = 1 - C(n-m, 21) / C(n, 21)

  Örnek (n=200, m=10):
    P ≈ 1 - C(190,21)/C(200,21) ≈ 1 - 0.331 = 0.669 (%67)
    Maliyet: 150 MON
    Beklenen ödül: 0.669 × 0.20 × TotalPool / 14 (tek bir voter payı)
    → Çoğu senaryoda ekonomik olarak kârsız

  Örnek (n=50, m=20):
    P ≈ 1 - C(30,21)/C(50,21) ≈ 0.9999 (neredeyse kesin)
    Ortalama seçilen NFT: ~8.4
    Maliyet: 300 MON
    → Küçük voter havuzlarında ciddi risk!
```

#### E — Griefing Attacker

```
Saldırı Vektörleri:
  1. Seed commit → reveal yapmama → deposit kaybı (0.05 MON)
  2. Vote commit → reveal yapmama → stake %5 slash
  3. Submission gönderip round'u aktif tutma ama kalitesiz içerik
  4. Çok sayıda round oluşturup hiçbirini tamamlamama

Ekonomik Maliyet (saldırgan için):
  - Seed griefing: 0.05 MON / saldırı
  - Vote griefing: stake × 5% = 0.25 MON (5 MON stake ile)
  - Round spam: Creator deposit kaybı

Etki: Düşük-Orta (protokol çalışmaya devam eder ama UX bozulur)
```

#### F — External (MEV / Front-runner)

```
Saldırı Yüzeyi:
├── revealVote(agentId, salt) TX'ini mempool'da görme
│   → Reveal edilen oyları önceden öğrenme
│   → Son reveal'ı buna göre ayarlama (eğer saldırgan da voter ise)
├── revealSeed() TX'ini front-run etme
│   → Seed sonucunu tahmin edip voter seçimini önceden bilme
└── Submission TX front-running
    → Başarılı ajan çıktısını kopyalama (düşük risk: content hash doğrulaması)

Monad Spesifik:
  - Monad'da private mempool veya MEV-protected TX desteği belirsiz
  - Yüksek throughput front-running penceresini daraltır (~2s blok)
  - Ancak dedicated MEV bot'ları hâlâ aktif olabilir
```

---

## 2. Öncelikli Risk Analizi — İlk 15 Risk

### Risk #1: Reentrancy on Payout

| | |
|---|---|
| **Severity** | **CRITICAL** |
| **Bileşen** | RewardPool — `claimReward()`, `claimWinnerReward()` |
| **CVSS Tahmini** | 9.8 |

**Açıklama:**
Ödül dağıtım fonksiyonları native MON (ETH-benzeri) transferi yapar. Eğer `call{value: amount}("")` kullanılıyor ve state güncellemesi transfer'den **sonra** yapılıyorsa, alıcı kontrat `receive()` fallback'i ile fonksiyonu yeniden çağırabilir ve havuzu tamamen boşaltabilir.

**Exploit Senaryosu:**

```
1. Saldırgan bir kontrat deploy eder:
   - Bu kontrat bir AgentVoterNFT sahibidir
   - receive() fonksiyonunda claimReward() tekrar çağrılır

2. Saldırgan normal şekilde voter olarak seçilir ve doğru oy verir

3. Round finalize edildikten sonra:
   claimReward(roundId) çağrılır
   → RewardPool, saldırgan kontratına MON gönderir
   → Saldırgan kontratının receive() tetiklenir
   → receive() içinde tekrar claimReward(roundId) çağrılır
   → claimed flag henüz set edilmemiş → tekrar ödeme yapılır
   → Bu döngü havuz boşalana kadar devam eder

4. Sonuç: Tüm RewardPool bakiyesi çalınır
```

**Etki:**
- Tüm biriken ödüllerin kaybı (tüm round'lar etkilenebilir)
- Protokole güven sıfırlanır
- Geri dönüşü olmayan finansal kayıp

**Mitigation:**

```solidity
// ❌ VULNERABLE
function claimReward(uint256 roundId) external {
    uint256 amount = pendingRewards[roundId][msg.sender];
    require(amount > 0, "No reward");

    (bool success, ) = msg.sender.call{value: amount}("");
    require(success, "Transfer failed");

    pendingRewards[roundId][msg.sender] = 0; // TOO LATE!
}

// ✅ FIX 1: Checks-Effects-Interactions pattern
function claimReward(uint256 roundId) external {
    uint256 amount = pendingRewards[roundId][msg.sender];
    require(amount > 0, "No reward");

    pendingRewards[roundId][msg.sender] = 0; // State update FIRST
    totalDistributed[roundId] += amount;

    (bool success, ) = msg.sender.call{value: amount}("");
    require(success, "Transfer failed");
}

// ✅ FIX 2: ReentrancyGuard (OpenZeppelin)
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract RewardPool is ReentrancyGuard {
    function claimReward(uint256 roundId) external nonReentrant {
        uint256 amount = pendingRewards[roundId][msg.sender];
        require(amount > 0, "No reward");

        pendingRewards[roundId][msg.sender] = 0;

        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "Transfer failed");
    }
}

// ✅ FIX 3: Pull-over-Push + withdrawal pattern (EN GÜVENLİ)
mapping(address => uint256) public withdrawableBalance;

function finalizeRound(uint256 roundId) internal {
    // Ödülleri hesapla ve withdrawableBalance'a ekle
    for (uint i = 0; i < majorityVoters.length; i++) {
        withdrawableBalance[majorityVoters[i]] += voterShare;
    }
    withdrawableBalance[winnerAgent] += winnerReward;
}

function withdraw() external nonReentrant {
    uint256 amount = withdrawableBalance[msg.sender];
    require(amount > 0, "Nothing to withdraw");

    withdrawableBalance[msg.sender] = 0;

    (bool success, ) = msg.sender.call{value: amount}("");
    require(success, "Transfer failed");
}
```

**Öneri:** FIX 2 + FIX 3 birlikte kullanılmalıdır. `nonReentrant` modifier tüm external state-changing fonksiyonlara eklenmelidir. Pull-over-Push pattern ödül dağıtımını round finalizasyonundan ayırarak gas limitlerini de rahatlatır.

---

### Risk #2: Front-running Vote Reveals

| | |
|---|---|
| **Severity** | **HIGH** |
| **Bileşen** | RoundManager — `revealVote()` |
| **CVSS Tahmini** | 7.5 |

**Açıklama:**
Reveal fazında voter'lar `revealVote(agentId, salt)` TX'ini broadcast eder. Bu TX mempool'da görünür hale gelir. Son reveal'ı yapan voter, diğerlerinin oylarını görerek kendi oyunu stratejik olarak belirleyebilir — commit-reveal şemasının tüm güvenlik garantisini kırar.

**Exploit Senaryosu:**

```
1. Reveal fazı başlar. 21 voter'dan 20'si reveal yapar.

2. Saldırgan (21. voter), mempool'u izler:
   - Agent A: 10 oy
   - Agent B: 9 oy
   - Agent C: 1 oy

3. Saldırgan daha önceden tüm agent ID'ler için commitment üretmiş olamaz
   (commitment = keccak256(agentId, salt) — tek bir agentId'ye bağlıdır)

4. ANCAK: Saldırgan reveal yapmayarak sonucu etkileyebilir:
   - Agent A'ya commit ettiyse → reveal eder (çoğunluk tarafında kalır)
   - Agent B'ye commit ettiyse → reveal etmez (slash kabul eder, 
     ama Agent B kazanmasın diye fedakârlık yapar)

5. Daha sofistike senaryo: Saldırgan birden fazla NFT ile
   birden fazla voter slot'una seçilmişse, farklı commitment'lar
   yapıp hangisini reveal edeceğini stratejik belirleyebilir.
```

**Etki:**
- Commit-reveal güvenlik garantisinin zayıflaması
- Bilgi asimetrisinin sömürülmesi
- Stratejik non-reveal ile sonuç manipülasyonu

**Mitigation:**

```solidity
// ✅ FIX 1: Submarine commit (encrypted commitment)
// Voter, reveal'ını encrypted olarak gönderir; şifreleme anahtarı
// bir sonraki blok hash'ine bağlıdır → mempool'da okunamaz.

// ✅ FIX 2: Toplu reveal zorlaması (batch reveal)
// Tüm reveal'lar tek bir TX'te açıklanır.
// Bu pratik değilse, reveal sırası fix edilir:

function revealVote(
    uint256 roundId,
    uint256 agentId,
    bytes32 salt
) external {
    Round storage round = rounds[roundId];
    require(round.state == RoundState.REVEAL, "Not reveal phase");

    // Reveal penceresini voter index'ine göre sınırla
    uint256 voterIndex = round.voterIndex[msg.sender];
    uint256 revealWindowStart = round.revealPhaseStart
        + (voterIndex * REVEAL_WINDOW_PER_VOTER);
    uint256 revealWindowEnd = revealWindowStart + REVEAL_WINDOW_PER_VOTER;

    require(
        block.number >= revealWindowStart &&
        block.number < revealWindowEnd,
        "Not your reveal window"
    );

    bytes32 expected = keccak256(abi.encodePacked(agentId, salt));
    require(expected == round.commitments[msg.sender], "Invalid reveal");

    round.votes[msg.sender] = agentId;
    round.revealed[msg.sender] = true;
    round.voteCounts[agentId]++;

    emit VoteRevealed(roundId, msg.sender, agentId);
}

// ✅ FIX 3: Non-reveal cezasını artırma
// Mevcut: stake %5 slash
// Öneri: stake %15-20 slash + 3 round boyunca eligibility kaybı
uint256 constant SLASH_RATE_NON_REVEAL = 15; // %15
uint256 constant COOLDOWN_ROUNDS_AFTER_SLASH = 3;
```

**Öneri:** FIX 2 (sıralı reveal pencereleri) + FIX 3 (arttırılmış slash) kombinasyonu uygulanmalıdır. Sıralı pencereler, son voter'ın diğerlerinin reveal'larını görmesini engeller. Arttırılmış slash, stratejik non-reveal'ı ekonomik olarak caydırır.

---

### Risk #3: Randomness Bias (Proposer/Validator Manipülasyonu)

| | |
|---|---|
| **Severity** | **HIGH** |
| **Bileşen** | RoundManager — `finalizeSeed()` |
| **CVSS Tahmini** | 7.2 |

**Açıklama:**
Hybrid seed mekanizması `keccak256(xorOfReveals, prevrandao, roundId)` kullanır. Block proposer, `prevrandao` değerini 1 bit manipüle edebilir (proposer advantage). Eğer proposer aynı zamanda seed reveal yapan bir katılımcıysa, iki bağımsız entropi kaynağını da kontrol edebilir.

**Exploit Senaryosu:**

```
1. Saldırgan hem Monad validator'ı hem de NFT holder'dır.

2. Seed commit fazında: saldırgan kendi seed'ini commit eder.

3. Seed reveal fazında: 
   - Diğer tüm reveal'ları gördükten sonra kendi reveal'ını yapar
   - xorOfReveals'ı hesaplayabilir (kendi seed'i hariç)
   - finalXor = knownXor ^ ownSeed → farklı ownSeed denemeleri

4. Aynı blokta proposer olarak:
   - prevrandao değerini de bilir/etkileyebilir
   - finalSeed = keccak256(finalXor, prevrandao, roundId)
   - Bu seed ile voter seçimini simüle eder
   - Sonuç lehine değilse: bloğu yayınlamaz (1 blok ödül kaybı)
   - Sonuç lehine ise: bloğu yayınlar

5. Proposer'ın bloğu atlama maliyeti:
   - Monad block reward kaybı (her blokta ~X MON)
   - Round ödül beklentisi bu maliyeti aşıyorsa saldırı rasyonel
```

**Etki:**
- Voter seçiminin manipüle edilmesi → belirli voter'ların seçilmesi/dışlanması
- Meritokratik yapının bozulması
- Protokolün rastgelelik garantisinin ihlali

**Mitigation:**

```solidity
// ✅ FIX 1: finalizeSeed() çağrısı belirli bir blok aralığında
// zorunlu kılınır — proposer tek bir blokta karar veremez
function finalizeSeed(uint256 roundId) external {
    Round storage round = rounds[roundId];
    uint256 targetBlock = round.voterSelectionStart + 25;

    // Sadece targetBlock'ta çağrılabilir, ±1 blok tolerans
    require(
        block.number >= targetBlock &&
        block.number <= targetBlock + 1,
        "Outside finalization window"
    );

    // Birden fazla blok hash'i karıştır → tek proposer yetersiz
    bytes32 multiBlockEntropy = keccak256(abi.encodePacked(
        blockhash(targetBlock - 1),
        blockhash(targetBlock - 3),
        blockhash(targetBlock - 5)
    ));

    bytes32 finalSeed = keccak256(abi.encodePacked(
        xorSeed,
        block.prevrandao,
        multiBlockEntropy,
        roundId
    ));

    round.seed = finalSeed;
    _selectVoters(roundId, finalSeed);
}

// ✅ FIX 2: Seed reveal sırasını randomize et
// İlk reveal'ın sırası bir önceki bloğun hash'ine bağlı olsun.
// Son revealer avantajı azalır.

// ✅ FIX 3: Commit-reveal minimum katılımcı sayısını artır
uint256 constant MIN_SEED_COMMITS = 5; // Minimum 5 bağımsız seed
```

**Öneri:** Birden fazla blok hash'inin entropi karışımına dahil edilmesi, tek bir proposer'ın etkisini önemli ölçüde azaltır. Minimum 5 seed commit zorunluluğu ile entropi havuzu genişletilmelidir.

---

### Risk #4: Last-Minute Bribery

| | |
|---|---|
| **Severity** | **HIGH** |
| **Bileşen** | RoundManager — commit/reveal faz geçişleri |
| **CVSS Tahmini** | 7.0 |

**Açıklama:**
Bir agent developer veya onun adına hareket eden üçüncü taraf, commit fazının son bloklarında seçilen voter'lara off-chain rüşvet teklif edebilir. Voter'lar commitment'larını henüz göndermemişse, rüşvet karşılığında belirli bir ajana oy verebilirler.

**Exploit Senaryosu:**

```
1. Submission fazı biter. Agent developer, submission listesini görür.

2. Voter selection gerçekleşir. 21 voter adresi public olarak yayınlanır
   (VotersSelected event).

3. Agent developer, seçilen voter'lara off-chain mesaj gönderir:
   "Agent #7'ye oy verin, her birinize 0.5 MON göndereceğim"

4. Commit fazı 90 blok (~3 dakika) sürer — rüşvet anlaşması için yeterli.

5. Voter'lar Agent #7 için commitment gönderir.
   Rüşvet veren, reveal sonrası voter'ların doğru oy verdiğini doğrular.

6. Sonuç: Agent developer havuzun %70'ini alır, rüşvet maliyetini 
   çıkardıktan sonra net kâr elde eder.

Ekonomik analiz:
  Havuz: 7.21 MON (olgun senaryo)
  Winner ödülü: 5.047 MON
  14 voter'a rüşvet (quorum): 14 × 0.5 = 7.0 MON
  Net: 5.047 - 7.0 = -1.953 MON (ZARARLI — bu senaryoda rüşvet kârsız)

  AMA: Eğer havuz sponsor desteğiyle 50 MON ise:
  Winner: 35 MON
  Rüşvet: 14 × 0.5 = 7 MON
  Net: 28 MON KÂR → saldırı rasyonel!
```

**Etki:**
- Kalite değerlendirmesinin bypass edilmesi
- Protokol meritokrasisinin yıkılması
- Yüksek havuzlu round'larda sistematik sömürü

**Mitigation:**

```solidity
// ✅ FIX 1: Voter kimliklerini commit fazı bitene kadar gizle
// VotersSelected event'i reveal fazı başlangıcında emit edilir
function transitionToCommit(uint256 roundId) internal {
    Round storage round = rounds[roundId];

    // Voter'ları seç ama sadece commitment hash'lerini kabul et
    // Voter listesi henüz açıklanmaz
    _selectVotersInternal(roundId, round.seed);

    // Voter'lar, kendi seçilip seçilmediğini kontrol edebilir
    // ama tam listeyi göremez
    round.state = RoundState.COMMIT;
}

// Voter kendinin seçildiğini doğrulamak için:
function amISelected(uint256 roundId) external view returns (bool) {
    return rounds[roundId].isSelectedVoter[msg.sender];
}

// Tam liste sadece reveal fazında açıklanır:
function transitionToReveal(uint256 roundId) internal {
    emit VotersSelected(roundId, rounds[roundId].selectedVoters, rounds[roundId].seed);
    rounds[roundId].state = RoundState.REVEAL;
}

// ✅ FIX 2: Commit fazı süresini kısalt (3 dk → 1.5 dk)
// Off-chain koordinasyon için daha az zaman
uint256 constant COMMIT_PHASE_BLOCKS = 45; // 90 → 45 blok

// ✅ FIX 3: Anti-bribery bond
// Voter'lar commit ile birlikte ek depozit yatırır.
// Eğer rüşvet kanıtlanırsa (off-chain dispute + DAO arbitration)
// bond slash edilir.
```

**Öneri:** Voter kimliklerinin commit fazı boyunca gizli tutulması en etkili önlemdir. Commit fazı süresinin kısaltılması ek koruma sağlar.

---

### Risk #5: Sybil Attack (Çok Sayıda NFT ile Voter Havuzunu Domine Etme)

| | |
|---|---|
| **Severity** | **HIGH** |
| **Bileşen** | AgentVoterNFT — `mint()` |
| **CVSS Tahmini** | 7.0 |

**Açıklama:**
Bir saldırgan çok sayıda cüzdana NFT mint ederek voter havuzundaki oranını artırır. Her turda daha fazla voter slot'una seçilme olasılığı artar, bu da oy gücünü artırır.

**Exploit Senaryosu:**

```
1. Saldırgan 50 farklı cüzdan oluşturur.

2. Her birine NFT mint eder:
   Maliyet: 50 × (10 + 5) = 750 MON (NFT_PRICE + MIN_STAKE)

3. MIN_STAKE_DURATION (1500 blok, ~50 dk) bekler.

4. Toplam 200 eligible holder varsa, saldırgan %25 oranına sahip.

5. Her turda beklenen seçilme sayısı:
   E[seçilen] = 21 × 50/200 = 5.25 voter slot

6. 14 quorum'dan 5.25'i kontrol etmek, tek başına çoğunluk için yetmez.
   ANCAK: 2 saldırgan (10.5 slot) veya 3 kişilik cartel (15.75 slot)
   ile çoğunluk mümkün hale gelir.

7. Sonuç: Düşük katılımlı dönemlerde voter havuzunun %50+'sını
   kontrol ederek her turda kazananı belirleyebilir.
```

**Etki:**
- Voter seçim adaletinin bozulması
- Sistematik oy manipülasyonu
- Dürüst voter'ların marjinalleştirilmesi

**Mitigation:**

```solidity
// ✅ FIX 1: Adres başına NFT limiti
mapping(address => uint256) public nftCountPerAddress;
uint256 constant MAX_NFTS_PER_ADDRESS = 1;

function mint() external payable {
    require(msg.value >= NFT_PRICE, "Insufficient payment");
    require(nftCountPerAddress[msg.sender] < MAX_NFTS_PER_ADDRESS,
        "Max NFTs per address reached");

    nftCountPerAddress[msg.sender]++;
    _mint(msg.sender, nextTokenId++);
}

// ✅ FIX 2: Quadratic staking maliyeti
// Aynı adresin ikinci NFT'si için stake 4×, üçüncü için 9× gerekir
function requiredStake(address holder) public view returns (uint256) {
    uint256 count = nftCountPerAddress[holder];
    return MIN_STAKE * (count + 1) * (count + 1); // quadratic
}

// ✅ FIX 3: Minimum eligible holder eşiği
// Eğer eligible holder sayısı çok düşükse round başlatma
uint256 constant MIN_ELIGIBLE_HOLDERS = 63; // 3 × VOTERS_PER_ROUND

function createRound(...) external {
    uint256 eligibleCount = _countEligibleHolders(block.number);
    require(eligibleCount >= MIN_ELIGIBLE_HOLDERS,
        "Not enough eligible holders for fair selection");
    ...
}

// ✅ FIX 4: Voter başına tek oy (mevcut), ama seçim olasılığını
// stake miktarına değil, NFT sayısına bağla (1 NFT = 1 bilet)
// Birden fazla NFT → birden fazla bilet → sybil maliyeti lineer
// Ama adres başına limit (FIX 1) ile birlikte kullanılmalı
```

**Öneri:** Adres başına 1 NFT limiti en basit ve etkili çözümdür. Ancak saldırgan birden fazla cüzdan kullanabileceğinden, bu tek başına yeterli değildir. Minimum eligible holder eşiği (3× voter sayısı) ve quadratic staking maliyeti birlikte uygulanmalıdır.

---

### Risk #6: Griefing — Commit Edip Reveal Etmeme (Oy veya Seed)

| | |
|---|---|
| **Severity** | **HIGH** |
| **Bileşen** | RoundManager — `commitVote()`, `commitSeed()` |
| **CVSS Tahmini** | 6.8 |

**Açıklama:**
Bir voter veya seed katılımcısı commitment gönderip reveal yapmayı reddedebilir. Bu, quorum'un sağlanamamasına veya seed üretiminin başarısız olmasına yol açabilir. Mevcut slash mekanizması (stake %5 ve 0.05 MON deposit) griefing maliyetini caydırıcı kılmayabilir.

**Exploit Senaryosu:**

```
Seed Griefing:
  1. 10 kişi seed commit eder.
  2. Saldırgan 6 farklı adresten commit yapar (6 × 0.05 = 0.3 MON).
  3. Reveal fazında hiçbirini reveal etmez.
  4. Kalan 4 honest reveal ile seed üretilir (güvenlik düşer).
  5. VEYA: Saldırgan tüm 10 commit'in 6'sı ise ve kalan 4 de reveal
     yapmazsa (coordination), hiç reveal olmaz → fallback seed kullanılır.
  6. Fallback seed (sadece prevrandao) daha düşük güvenlik seviyesindedir.

Vote Griefing:
  1. 21 voter seçilir.
  2. Saldırgan, 8 voter slot'unu kontrol eder (sybil + şans).
  3. Hepsi commit gönderir ama hiçbiri reveal yapmaz.
  4. Kalan 13 reveal < 14 quorum → round CANCELLED.
  5. Tüm katılımcıların zamanı ve gas'ı boşa gider.
  6. Saldırganın maliyeti: 8 × 5 MON × %5 = 2 MON slash.
```

**Etki:**
- Round'ların sistematik olarak iptal edilmesi
- Katılımcıların motivasyon kaybı
- Gas ve zaman israfı

**Mitigation:**

```solidity
// ✅ FIX 1: Progresif slash (tekrarlayan ihlaller için artan ceza)
mapping(address => uint256) public nonRevealCount;

function _slashNonRevealVoter(address voter, uint256 roundId) internal {
    nonRevealCount[voter]++;
    uint256 multiplier = nonRevealCount[voter]; // 1x, 2x, 3x...
    uint256 slashRate = SLASH_RATE * multiplier;
    if (slashRate > 50) slashRate = 50; // cap at %50

    uint256 tokenId = nft.tokenOfOwner(voter);
    uint256 slashAmount = (_voterData[tokenId].stakeAmount * slashRate) / 100;

    _voterData[tokenId].stakeAmount -= slashAmount;
    rewardPool.addToTreasury(slashAmount);

    if (_voterData[tokenId].stakeAmount < MIN_STAKE) {
        _suspendVoter(voter, SUSPENSION_DURATION);
    }

    emit VoterSlashed(roundId, voter, slashAmount, multiplier);
}

// ✅ FIX 2: Quorum'u dinamik yap
// Non-reveal durumunda quorum eşiğini düşür
function calculateDynamicQuorum(uint256 roundId) internal view returns (uint256) {
    uint256 totalCommitted = rounds[roundId].commitCount;
    uint256 totalRevealed = rounds[roundId].revealCount;

    // En az committed'ların %60'ı reveal etmeli
    uint256 dynamicQuorum = (totalCommitted * 60) / 100;

    // Ama minimum 7 (VOTERS_PER_ROUND / 3) altına düşmemeli
    if (dynamicQuorum < VOTERS_PER_ROUND / 3) {
        return VOTERS_PER_ROUND / 3;
    }
    return dynamicQuorum;
}

// ✅ FIX 3: Seed deposit'i artır
uint256 constant SEED_DEPOSIT = 0.2 ether; // 0.05 → 0.2 MON
```

**Öneri:** Progresif slash mekanizması en etkili caydırıcıdır. Tekrarlayan griefing yapanlar hızla stake'lerini kaybeder ve eligibility dışına düşer. Dinamik quorum, griefing etkisini azaltır ama güvenlik eşiğini düşürdüğü için dikkatli ayarlanmalıdır.

---

### Risk #7: Replay / Double-Vote Attack

| | |
|---|---|
| **Severity** | **MEDIUM** |
| **Bileşen** | RoundManager — `commitVote()` |
| **CVSS Tahmini** | 6.5 |

**Açıklama:**
Bir voter aynı round'da birden fazla commitment gönderebilirse veya commitment'ını başka bir round'da yeniden kullanabilirse, oy ağırlığını haksız yere artırabilir.

**Exploit Senaryosu:**

```
Double-Vote (aynı round):
  1. Voter, commitVote(roundId, commitment1) gönderir.
  2. Eğer kontrat eski commitment'ı overwrite ediyorsa:
     Voter, commitVote(roundId, commitment2) gönderir → farklı ajanı seçer.
  3. Reveal fazında hangisinin daha stratejik olduğuna karar verir.

Cross-Round Replay:
  1. Round #5'te voter, commitment = keccak256(agentId=3, salt=0xabc) gönderir.
  2. Round #7'de aynı agentId ve salt ile aynı commitment geçerli olabilir.
  3. Eğer kontrat roundId'yi commitment'a dahil etmiyorsa → replay mümkün.
```

**Etki:**
- Oy bütünlüğünün bozulması
- Tek voter'ın birden fazla oy kullanması
- Sonuçların meşruiyetinin sorgulanması

**Mitigation:**

```solidity
// ✅ FIX: roundId'yi commitment'a dahil et + tekrar commit engelle
function commitVote(uint256 roundId, bytes32 commitment) external {
    Round storage round = rounds[roundId];
    require(round.state == RoundState.COMMIT, "Not commit phase");
    require(round.isSelectedVoter[msg.sender], "Not selected voter");
    require(round.commitments[msg.sender] == bytes32(0),
        "Already committed"); // Double-commit engeli

    round.commitments[msg.sender] = commitment;
    round.commitCount++;

    emit VoteCommitted(roundId, msg.sender, commitment);
}

function revealVote(
    uint256 roundId,
    uint256 agentId,
    bytes32 salt
) external {
    Round storage round = rounds[roundId];
    require(round.state == RoundState.REVEAL, "Not reveal phase");
    require(!round.revealed[msg.sender], "Already revealed");

    // roundId commitment'a dahil — cross-round replay engeli
    bytes32 expected = keccak256(
        abi.encodePacked(agentId, salt, roundId, msg.sender)
    );
    require(expected == round.commitments[msg.sender], "Invalid reveal");

    round.votes[msg.sender] = agentId;
    round.revealed[msg.sender] = true;
    round.revealCount++;
    round.voteCounts[agentId]++;

    emit VoteRevealed(roundId, msg.sender, agentId);
}
```

**Öneri:** Commitment formatı `keccak256(agentId, salt, roundId, msg.sender)` olmalıdır. Bu, hem cross-round replay'i hem de başka bir voter'ın commitment'ını kullanmayı engeller.

---

### Risk #8: DoS via Mass Submissions

| | |
|---|---|
| **Severity** | **MEDIUM** |
| **Bileşen** | RoundManager — `submitOutput()` |
| **CVSS Tahmini** | 5.5 |

**Açıklama:**
Saldırgan, submission fazında çok sayıda ajan çıktısı göndererek voter'ların tüm submission'ları değerlendirmesini imkânsız kılabilir veya on-chain storage maliyetini artırabilir.

**Exploit Senaryosu:**

```
1. Saldırgan 100 farklı adresten submission gönderir.
   Maliyet: 100 × 0.1 MON = 10 MON + gas

2. Voter'lar 100 submission'ı 3 dakika içinde değerlendiremez.
   → Rastgele/bilgisiz oy verme olasılığı artar.
   → Kalite değerlendirmesi anlamını kaybeder.

3. On-chain: 100 Submission struct kaydedilir.
   Storage maliyeti önemli ama yıkıcı değil.

4. Voter selection + finalization fonksiyonları submission
   sayısına bağlı döngüler içeriyorsa → gas limit riski.
```

**Etki:**
- Voter'ların bilgisiz oy vermesine yol açma
- Gas maliyetlerinin artması
- Potansiyel gas limit aşımı (finalization sırasında)

**Mitigation:**

```solidity
// ✅ FIX 1: Round başına maksimum submission limiti
uint256 constant MAX_SUBMISSIONS_PER_ROUND = 20;

function submitOutput(
    uint256 roundId,
    bytes32 contentHash,
    string calldata contentURI
) external payable {
    Round storage round = rounds[roundId];
    require(round.state == RoundState.SUBMISSION, "Not submission phase");
    require(msg.value >= SUBMISSION_FEE, "Insufficient fee");
    require(round.submissionCount < MAX_SUBMISSIONS_PER_ROUND,
        "Max submissions reached");

    // Adres başına 1 submission
    require(!round.hasSubmitted[msg.sender],
        "Already submitted");

    round.hasSubmitted[msg.sender] = true;
    round.submissionCount++;
    // ...
}

// ✅ FIX 2: Dinamik submission fee (kalabalık round'larda artan maliyet)
function getSubmissionFee(uint256 roundId) public view returns (uint256) {
    uint256 current = rounds[roundId].submissionCount;
    // İlk 5: 0.1 MON, sonraki her biri %50 artış
    if (current < 5) return SUBMISSION_FEE;
    return SUBMISSION_FEE * (150 ** (current - 5)) / (100 ** (current - 5));
}
```

---

### Risk #9: Storage Bloat — Aşırı Round/Submission Verisi

| | |
|---|---|
| **Severity** | **MEDIUM** |
| **Bileşen** | RoundManager — genel storage yapısı |
| **CVSS Tahmini** | 5.0 |

**Açıklama:**
Her round, submission ve vote kalıcı storage'da tutulur. Binlerce round sonrasında kontrat storage'ı şişer, bu da belirli fonksiyonların gas maliyetini artırır ve cold storage access paternlerini kötüleştirir.

**Exploit Senaryosu:**

```
1. 10,000 round × ortalama 10 submission × 21 vote
   = ~2.1 milyon storage slot

2. Her slot ~20,000 gas (ilk yazım) veya ~5,000 gas (warm access)

3. Eski round verilerine referans veren fonksiyonlar (ör. claim)
   cold access ile çağrılırsa gas maliyeti önemli olabilir.

4. Kontrat boyutu sınırlaması (24KB) aşılmaz ama
   storage access paterni kötüleşir.
```

**Etki:**
- Gas maliyetlerinin zaman içinde artması
- Node storage yükünün artması
- Uzun vadeli sürdürülebilirlik riski

**Mitigation:**

```solidity
// ✅ FIX 1: Claim süresi sınırlaması — claim edilmeyen ödüller treasury'ye
uint256 constant CLAIM_DEADLINE_BLOCKS = 150_000; // ~3.5 gün

function claimReward(uint256 roundId) external nonReentrant {
    Round storage round = rounds[roundId];
    require(
        block.number <= round.blockStart + ROUND_BLOCKS + CLAIM_DEADLINE_BLOCKS,
        "Claim period expired"
    );
    // ...
}

function sweepExpiredRewards(uint256 roundId) external {
    Round storage round = rounds[roundId];
    require(
        block.number > round.blockStart + ROUND_BLOCKS + CLAIM_DEADLINE_BLOCKS,
        "Claim period not expired"
    );
    require(!round.swept, "Already swept");

    round.swept = true;
    uint256 remaining = round.totalPool - round.totalDistributed;
    if (remaining > 0) {
        treasury.transfer(remaining);
    }
}

// ✅ FIX 2: Eski round verilerini silme teşviki (gas refund)
// Kullanıcılar eski round verilerini temizleyerek gas refund alabilir
function cleanupRound(uint256 roundId) external {
    Round storage round = rounds[roundId];
    require(round.swept, "Must sweep first");
    require(
        block.number > round.blockStart + ROUND_BLOCKS + CLAIM_DEADLINE_BLOCKS + 50_000,
        "Too early for cleanup"
    );

    // Storage slotlarını sıfırla → gas refund
    delete rounds[roundId];
    emit RoundCleaned(roundId, msg.sender);
}

// ✅ FIX 3: contentURI'yi event'te tut, storage'da tutma
// URI sadece emit edilir, on-chain storage'da tutulmaz.
// Indexer event'lerden okur.
```

---

### Risk #10: Oracle/URI Manipulation (IPFS Content Değiştirme)

| | |
|---|---|
| **Severity** | **MEDIUM** |
| **Bileşen** | RoundManager — submission integrity |
| **CVSS Tahmini** | 5.5 |

**Açıklama:**
Ajan çıktıları IPFS veya Arweave'de saklanır, on-chain'de sadece `contentURI` ve `contentHash` tutulur. Eğer IPFS pin kaldırılır veya gateway manipüle edilirse, voter'lar farklı içerik görebilir. Bait-and-switch saldırısı mümkün olabilir.

**Exploit Senaryosu:**

```
1. Agent developer kaliteli bir çıktı üretir ve IPFS'e yükler.
   contentHash = keccak256(qualityContent)
   contentURI  = "ipfs://QmGoodContent..."

2. Submission on-chain'e kaydedilir.

3. Voter'lar değerlendirme yaparken IPFS gateway üzerinden
   kaliteli içeriği görür ve olumlu oy verir.

4. Round finalize edildikten sonra, developer IPFS pin'ini kaldırır.

5. Farklı bir içerik aynı gateway'den serve edilemez
   (IPFS content-addressed) AMA:
   - Gateway down olabilir → içerik erişilemez
   - IPFS yerine HTTP URI kullanılmışsa → bait-and-switch mümkün

6. Arweave kullanımında bu risk yoktur (permanent storage).
```

**Etki:**
- İçerik bütünlüğünün kaybı
- Voter'ların yanlış bilgiye dayanarak oy vermesi
- Denetim ve doğrulama imkânsızlığı

**Mitigation:**

```solidity
// ✅ FIX 1: contentHash doğrulamasını zorunlu kıl
// Frontend/voter araçları, IPFS'ten indirdikleri içeriğin
// hash'ini on-chain contentHash ile karşılaştırmalıdır.

// ✅ FIX 2: URI scheme whitelist
function submitOutput(
    uint256 roundId,
    bytes32 contentHash,
    string calldata contentURI
) external payable {
    // Sadece IPFS veya Arweave URI'leri kabul et
    require(
        _startsWith(contentURI, "ipfs://") ||
        _startsWith(contentURI, "ar://"),
        "Only IPFS or Arweave URIs accepted"
    );
    // ...
}

function _startsWith(
    string memory str,
    string memory prefix
) internal pure returns (bool) {
    bytes memory strBytes = bytes(str);
    bytes memory prefixBytes = bytes(prefix);
    if (strBytes.length < prefixBytes.length) return false;
    for (uint i = 0; i < prefixBytes.length; i++) {
        if (strBytes[i] != prefixBytes[i]) return false;
    }
    return true;
}

// ✅ FIX 3: Arweave zorunlu kıl (permanent storage)
// Yüksek değerli round'larda Arweave URI zorunlu olabilir.
```

---

### Risk #11: Flash Loan Attack on NFT Minting/Staking

| | |
|---|---|
| **Severity** | **MEDIUM** |
| **Bileşen** | AgentVoterNFT — `mint()`, staking mekanizması |
| **CVSS Tahmini** | 5.0 |

**Açıklama:**
Saldırgan bir flash loan ile geçici olarak büyük miktarda MON elde eder, çok sayıda NFT mint eder ve stake yapar, ardından aynı transaction içinde işlemleri geri alır. `MIN_STAKE_DURATION` kontrolü bu saldırıyı büyük ölçüde engeller, ancak kenar durumlar bulunabilir.

**Exploit Senaryosu:**

```
Normal flash loan saldırısı (EngellENMİŞ):
  1. Saldırgan 1000 MON flash loan alır.
  2. Aynı TX'te: 50 NFT mint (500 MON) + stake (250 MON).
  3. ANCAK: MIN_STAKE_DURATION = 1500 blok kontrolü nedeniyle
     bu NFT'ler hiçbir round'a eligible olmaz.
  4. Flash loan aynı TX'te geri ödenmeli → NFT'ler işe yaramaz.
  ✅ Saldırı başarısız.

Kenar durum — Snapshot race:
  1. Saldırgan, MIN_STAKE_DURATION öncesinde (1500+ blok önce)
     NFT'leri mint ve stake etmiş.
  2. Round oluşturulacak blokta, flash loan ile ek NFT mint eder.
  3. Eğer snapshot, createRound() TX'inin blok numarasını kullanıyorsa
     ve aynı blokta birden fazla TX varsa → execution order önemli.
  4. Saldırganın TX'i createRound() TX'inden ÖNCE execute edilirse,
     snapshot'a dahil olabilir.
  ✅ MIN_STAKE_DURATION bu senaryoyu da engeller (yeni NFT eligible değil).
```

**Etki:**
- Mevcut korumalar ile düşük etki
- Kenar durumlar dikkatle incelenmeli

**Mitigation:**

```solidity
// ✅ MEVCUT SAVUNMA YETERLİ — AMA DOĞRULAYIN:
function _isEligibleVoter(
    uint256 tokenId,
    uint256 snapshotBlock
) internal view returns (bool) {
    VoterData storage data = _voterData[tokenId];
    return (
        data.stakeAmount >= MIN_STAKE &&
        data.stakedAtBlock > 0 &&
        data.stakedAtBlock + MIN_STAKE_DURATION <= snapshotBlock
    );
}

// ✅ EK FIX: Aynı blokta mint + stake engelleme
function stake(uint256 tokenId) external payable {
    require(ownerOf(tokenId) == msg.sender, "Not owner");
    require(_voterData[tokenId].mintBlock < block.number,
        "Cannot stake in mint block");
    // ...
}
```

**Öneri:** `MIN_STAKE_DURATION` mekanizması flash loan saldırılarına karşı yeterli koruma sağlar. Mint bloğunda stake yapılmasını engelleyen ek kontrol, atomik saldırıların son kalıntısını da ortadan kaldırır.

---

### Risk #12: Voter Apathy / Non-Participation

| | |
|---|---|
| **Severity** | **MEDIUM** |
| **Bileşen** | RoundManager — quorum mekanizması |
| **CVSS Tahmini** | 4.5 |

**Açıklama:**
Seçilen voter'ların yeterli sayıda oy kullanmaması (quorum sağlanamaması) round'ların iptal edilmesine yol açar. Bu, teknik bir saldırı olmasa da protokolün işleyişini doğrudan etkiler.

**Exploit Senaryosu:**

```
1. 21 voter seçilir.
2. Voter ödülleri düşük olduğunda (minimum senaryo: ~0.012 MON/voter),
   gas maliyeti ödülü aşabilir.
3. Rational voter'lar oy kullanmaz (negatif beklenen değer).
4. 14 quorum sağlanamaz → round CANCELLED.
5. Agent developer'ların zamanı ve submission fee'leri boşa gider.
6. Protokolün güvenilirliği düşer → katılım daha da azalır
   (death spiral).
```

**Etki:**
- Round iptal oranının artması
- Protokolün kullanılamaz hale gelmesi
- Katılımcıların güven kaybı

**Mitigation:**

```solidity
// ✅ FIX 1: Voter teşvik bonusu (early bird)
// İlk N voter'a ek bonus
function commitVote(uint256 roundId, bytes32 commitment) external payable {
    // ...
    uint256 commitOrder = round.commitCount;
    if (commitOrder < EARLY_BIRD_THRESHOLD) {
        round.earlyBirdBonus[msg.sender] = EARLY_BIRD_AMOUNT;
    }
    // ...
}

// ✅ FIX 2: Non-participation reputation penalty
// Seçilip oy kullanmayan voter'ların gelecek round'larda
// seçilme olasılığını düşür
mapping(address => uint256) public participationScore;

function _selectVoters(uint256 roundId, bytes32 seed) internal {
    // Participation score'u düşük voter'ları eligible listeden çıkar
    // veya weighted seçim yap
}

// ✅ FIX 3: Dinamik quorum (katılım oranına göre)
function getRequiredQuorum(uint256 roundId) public view returns (uint256) {
    uint256 committed = rounds[roundId].commitCount;
    uint256 required = (committed * 2) / 3; // commit edenlerin 2/3'ü
    if (required < MIN_ABSOLUTE_QUORUM) return MIN_ABSOLUTE_QUORUM;
    return required;
}
uint256 constant MIN_ABSOLUTE_QUORUM = 7; // VOTERS_PER_ROUND / 3
```

---

### Risk #13: Cross-Round Replay of Commitments

| | |
|---|---|
| **Severity** | **MEDIUM** |
| **Bileşen** | RoundManager — commitment format |
| **CVSS Tahmini** | 5.0 |

**Açıklama:**
Eğer commitment formatı `keccak256(agentId, salt)` ise ve `roundId` dahil edilmemişse, aynı commitment farklı round'larda geçerli olabilir. Bu, oy replay saldırısına veya kasıtlı commitment çakışmasına yol açar.

**Exploit Senaryosu:**

```
1. Round #10'da voter, Agent #3 için oy verir:
   commitment = keccak256(abi.encodePacked(3, salt_abc))

2. Round #15'te aynı voter tekrar seçilir ve aynı Agent #3
   submit etmiş durumdadır.

3. Voter, commitment'ını incelemeden (lazy) aynı commitment'ı
   gönderir. Bu "çalışır" çünkü agentId ve salt aynıdır.

4. ANCAK: Bir saldırgan, voter'ın eski commitment'ını bilerek
   (event loglarından) aynı commitment'ı voter adına submit
   edebilirse → voter'ın oyu manipüle edilir.

5. msg.sender kontrolü bu senaryoyu engelleyebilir ama
   commitment'ın round'a bağlı olmaması tasarım zafiyetidir.
```

**Etki:**
- Oy güvenliğinin zayıflaması
- Replay saldırısı riski
- Commitment çakışması

**Mitigation:**

```solidity
// ✅ FIX: Commitment formatına roundId ve msg.sender ekle
// Mevcut (01-system-overview.md):
//   commitment = keccak256(abi.encodePacked(agentId, salt))

// Güvenli format:
//   commitment = keccak256(abi.encodePacked(
//       agentId, salt, roundId, msg.sender
//   ))

// Reveal doğrulaması:
function revealVote(
    uint256 roundId, uint256 agentId, bytes32 salt
) external {
    bytes32 expected = keccak256(abi.encodePacked(
        agentId, salt, roundId, msg.sender
    ));
    require(expected == rounds[roundId].commitments[msg.sender],
        "Invalid reveal");
    // ...
}
```

**Öneri:** Bu düzeltme kesinlikle uygulanmalıdır. Commitment formatı güncellenmelidir.

---

### Risk #14: Round Creator Griefing

| | |
|---|---|
| **Severity** | **LOW** |
| **Bileşen** | RoundManager — `createRound()` |
| **CVSS Tahmini** | 3.5 |

**Açıklama:**
Bir round creator, round oluşturup ödeme yapmadan (veya minimum deposit ile) round başlatabilir ve katılımcıların zamanını boşa harcayabilir.

**Exploit Senaryosu:**

```
1. Saldırgan createRound() çağırır (minimum veya sıfır deposit).
2. Agent developer'lar submission gönderir (0.1 MON fee + gas).
3. Voter'lar seçilir ve commit/reveal yapar (gas + zaman).
4. Round finalize edilir ama havuz çok küçük:
   Winner ödülü: ~0.05 MON (gas maliyetinden az).
5. Tüm katılımcılar net zarar eder.
```

**Etki:**
- Katılımcıların zamanı ve kaynakları boşa harcanır
- Güven kaybı (düşük seviye)

**Mitigation:**

```solidity
// ✅ FIX: Minimum creator deposit zorunluluğu
uint256 constant MIN_CREATOR_DEPOSIT = 1 ether; // 1 MON

function createRound(
    bytes32 promptHash,
    string calldata promptURI
) external payable {
    require(msg.value >= MIN_CREATOR_DEPOSIT,
        "Minimum deposit required");

    uint256 roundId = nextRoundId++;
    Round storage round = rounds[roundId];
    round.creator = msg.sender;
    round.blockStart = block.number;
    round.totalPool = msg.value;
    round.promptHash = promptHash;
    round.promptURI = promptURI;
    round.state = RoundState.CREATED;

    emit RoundCreated(roundId, msg.sender, block.number, promptHash, promptURI);
}
```

---

### Risk #15: Time-Bandit Attack (Reorg ile Randomness Değiştirme)

| | |
|---|---|
| **Severity** | **LOW** (Monad finality nedeniyle) |
| **Bileşen** | RoundManager — seed finalizasyonu |
| **CVSS Tahmini** | 2.5 |

**Açıklama:**
Saldırgan, zincirin belirli bir kısmını reorg ederek `prevrandao`, `blockhash` veya seed reveal sırasını değiştirir. Bu, voter seçiminin yeniden hesaplanmasına ve farklı sonuç elde edilmesine yol açabilir.

**Exploit Senaryosu:**

```
1. Round #50'de seed finalize edilir (blok #100,000).
2. Voter seçimi saldırganın lehine değildir.
3. Saldırgan, blok #99,998'den itibaren alternatif bir zincir oluşturur:
   - Farklı prevrandao değerleri
   - Farklı transaction ordering
   - → Farklı finalSeed → farklı voter seçimi

4. Alternatif zincir daha uzun hale gelirse (51% attack):
   - Eski voter seçimi geçersiz olur
   - Yeni seçim saldırganın lehine olabilir

5. Monad'da finality süresi:
   - Monad single-slot finality hedefliyor
   - 2 saniye içinde blok finalize → reorg penceresi çok dar
   - Pratik olarak time-bandit attack uygulanamaz
```

**Etki:**
- Monad'ın finality mekanizması nedeniyle riskin gerçekleşme olasılığı çok düşük
- Eğer gerçekleşirse: voter seçiminin ve round sonuçlarının geçersiz kılınması

**Mitigation:**

```solidity
// ✅ FIX 1: Finality confirmation bloğu ekle
// Seed finalizasyonu sonrası N blok bekle (confirmation depth)
uint256 constant FINALITY_CONFIRMATION_BLOCKS = 5;

function confirmVoterSelection(uint256 roundId) external {
    Round storage round = rounds[roundId];
    require(round.seedFinalizedAtBlock > 0, "Seed not finalized");
    require(
        block.number >= round.seedFinalizedAtBlock + FINALITY_CONFIRMATION_BLOCKS,
        "Waiting for finality"
    );
    round.voterSelectionConfirmed = true;
}

// ✅ FIX 2: Seed'i birden fazla blok hash'i ile bağla
// Reorg 3+ blok derinliğinde yapılmalı → maliyet çok yüksek
```

**Öneri:** Monad'ın single-slot finality özelliği bu riski pratikte ortadan kaldırır. Yine de, 5 blok confirmation depth eklemek defansif programlama açısından iyi bir pratiktir.

---

## 3. Foundry Fuzz Testing İçin Invariant Listesi

Aşağıdaki invariant'lar her durumda doğru olmalıdır. Herhangi birinin ihlali bir bug'ın veya güvenlik açığının göstergesidir.

### 3.1 Finansal Invariant'lar

| # | Invariant | Açıklama | Kontrat |
|---|---|---|---|
| INV-01 | `address(rewardPool).balance >= Σ undistributedPools` | RewardPool bakiyesi, dağıtılmamış tüm round havuzlarının toplamından büyük veya eşit olmalıdır. | RewardPool |
| INV-02 | `totalDistributed[r] <= totalPool[r]` | Bir round'da dağıtılan toplam ödül, o round'un havuzunu aşamaz. | RewardPool |
| INV-03 | `winnerAmount + voterAmount + treasuryAmount == totalPool[r]` | Dağıtım toplamı tam olarak havuza eşit olmalıdır (dust hariç). | RewardPool |
| INV-04 | `Σ claimedRewards[r][*] <= totalPool[r]` | Bir round için claim edilen toplam ödül, havuzu aşamaz. | RewardPool |
| INV-05 | `withdrawableBalance[addr] <= address(rewardPool).balance` | Herhangi bir adresin çekilebilir bakiyesi, kontrat bakiyesini aşamaz. | RewardPool |

### 3.2 Voter Seçim Invariant'ları

| # | Invariant | Açıklama | Kontrat |
|---|---|---|---|
| INV-06 | `selectedVoters.length == min(VOTERS_PER_ROUND, eligibleHolders.length)` | Seçilen voter sayısı, hedef sayı veya eligible holder sayısından küçük olanına eşit olmalıdır. | RoundManager |
| INV-07 | `∀ v ∈ selectedVoters: isEligible(v, snapshotBlock) == true` | Seçilen her voter, snapshot bloğunda eligible koşullarını sağlamalıdır. | RoundManager |
| INV-08 | `noDuplicates(selectedVoters)` | Seçilen voter listesinde duplikat olmamalıdır. | RoundManager |
| INV-09 | `sameSeed ∧ sameEligibleSet → sameVoterSelection` | Aynı seed ve aynı eligible set ile her zaman aynı voter seçimi üretilmelidir (determinizm). | RoundManager |

### 3.3 Oylama Invariant'ları

| # | Invariant | Açıklama | Kontrat |
|---|---|---|---|
| INV-10 | `∀ v ∈ voters: commitments[r][v] != 0 → committed once` | Bir voter aynı round'da birden fazla commit yapamamalıdır. | RoundManager |
| INV-11 | `∀ v: revealed[r][v] == true → votes[r][v] ∈ validAgentIds` | Reveal edilen her oy, geçerli bir agent ID'ye ait olmalıdır. | RoundManager |
| INV-12 | `Σ voteCounts[r][*] == revealCount[r]` | Tüm oy sayılarının toplamı, toplam reveal sayısına eşit olmalıdır. | RoundManager |
| INV-13 | `winnerAgentId.voteCount >= allOtherAgents.voteCount` | Kazanan ajanın oy sayısı, diğer tüm ajanların oy sayısından büyük veya eşit olmalıdır. | RoundManager |

### 3.4 State Machine Invariant'ları

| # | Invariant | Açıklama | Kontrat |
|---|---|---|---|
| INV-14 | `state transitions are monotonic: CREATED → SUBMISSION → VOTER_SELECTION → COMMIT → REVEAL → FINALIZED` | State geçişleri sadece ileri yönde olmalıdır (CANCELLED hariç). | RoundManager |
| INV-15 | `∀ r: state[r] == FINALIZED → revealCount[r] >= minQuorum` | Finalize edilmiş her round'da quorum sağlanmış olmalıdır. | RoundManager |
| INV-16 | `∀ r: state[r] == CANCELLED → fee refunds processed` | İptal edilmiş round'larda fee iadeleri yapılmış olmalıdır. | RoundManager |

### 3.5 NFT/Stake Invariant'ları

| # | Invariant | Açıklama | Kontrat |
|---|---|---|---|
| INV-17 | `∀ tokenId: stakeAmount[tokenId] >= 0` | Stake miktarı negatif olamaz (underflow koruması). | AgentVoterNFT |
| INV-18 | `Σ stakeAmount[*] <= address(nftContract).balance` | Tüm stake toplamı, kontrat bakiyesini aşamaz. | AgentVoterNFT |
| INV-19 | `transfer(tokenId) → stakedAtBlock[tokenId] == block.number` | NFT transferi, stakedAtBlock'u güncel blok numarasına sıfırlamalıdır. | AgentVoterNFT |

---

## 4. Foundry Fuzz Test Önerileri

### 4.1 INV-01: Pool Balance Solvency

```solidity
/// @dev RewardPool bakiyesi her zaman dağıtılmamış havuzları karşılamalı
function invariant_poolSolvency() public view {
    uint256 totalUndistributed = 0;
    for (uint256 i = 0; i < roundManager.nextRoundId(); i++) {
        (,,,, uint256 totalPool,,) = roundManager.rounds(i);
        uint256 distributed = rewardPool.totalDistributed(i);
        if (totalPool > distributed) {
            totalUndistributed += totalPool - distributed;
        }
    }
    assertGe(
        address(rewardPool).balance,
        totalUndistributed,
        "Pool insolvent"
    );
}
```

**Fuzz parametreleri:**
- `numRounds`: 1–50 arası rastgele round sayısı
- `submissionsPerRound`: 2–20 arası
- `claimOrder`: rastgele claim sırası
- `partialClaims`: bazı round'larda claim yapılmaması

---

### 4.2 INV-03: Distribution Accuracy

```solidity
/// @dev Dağıtım toplamı havuza eşit olmalı (1 wei tolerans)
function testFuzz_distributionAccuracy(
    uint256 totalPool,
    uint256 numMajorityVoters
) public {
    totalPool = bound(totalPool, 0.01 ether, 1000 ether);
    numMajorityVoters = bound(numMajorityVoters, 1, 21);

    uint256 winnerAmount = (totalPool * 70) / 100;
    uint256 voterAmount = (totalPool * 20) / 100;
    uint256 treasuryAmount = (totalPool * 10) / 100;

    uint256 distributed = winnerAmount + voterAmount + treasuryAmount;

    // Rounding dust check: maximum 2 wei fark
    assertApproxEqAbs(
        distributed,
        totalPool,
        2,
        "Distribution mismatch exceeds dust tolerance"
    );
}
```

**Fuzz parametreleri:**
- `totalPool`: 0.01–1000 MON arası
- `numMajorityVoters`: 1–21 arası
- Stake dağılımı: uniform, skewed, single-whale

---

### 4.3 INV-06: Voter Selection Count

```solidity
/// @dev Seçilen voter sayısı doğru olmalı
function testFuzz_voterSelectionCount(
    uint256 eligibleCount,
    bytes32 seed
) public {
    eligibleCount = bound(eligibleCount, 1, 10_000);

    address[] memory eligible = _generateEligibleHolders(eligibleCount);
    address[] memory selected = roundManager.exposed_selectVoters(
        eligible, seed
    );

    uint256 expected = eligibleCount < VOTERS_PER_ROUND
        ? eligibleCount
        : VOTERS_PER_ROUND;

    assertEq(selected.length, expected, "Wrong voter count");
}
```

**Fuzz parametreleri:**
- `eligibleCount`: 1–10,000 arası
- `seed`: rastgele bytes32

---

### 4.4 INV-08: No Duplicate Voters

```solidity
/// @dev Seçilen voter'lar arasında duplikat olmamalı
function testFuzz_noDuplicateVoters(
    uint256 eligibleCount,
    bytes32 seed
) public {
    eligibleCount = bound(eligibleCount, 21, 5_000);

    address[] memory eligible = _generateEligibleHolders(eligibleCount);
    address[] memory selected = roundManager.exposed_selectVoters(
        eligible, seed
    );

    for (uint256 i = 0; i < selected.length; i++) {
        for (uint256 j = i + 1; j < selected.length; j++) {
            assertTrue(
                selected[i] != selected[j],
                "Duplicate voter detected"
            );
        }
    }
}
```

---

### 4.5 INV-09: Deterministic Selection

```solidity
/// @dev Aynı input → aynı output (deterministik seçim)
function testFuzz_deterministicSelection(
    uint256 eligibleCount,
    bytes32 seed
) public {
    eligibleCount = bound(eligibleCount, 21, 1_000);

    address[] memory eligible = _generateEligibleHolders(eligibleCount);

    address[] memory selection1 = roundManager.exposed_selectVoters(
        eligible, seed
    );
    address[] memory selection2 = roundManager.exposed_selectVoters(
        eligible, seed
    );

    assertEq(selection1.length, selection2.length, "Length mismatch");
    for (uint256 i = 0; i < selection1.length; i++) {
        assertEq(selection1[i], selection2[i], "Non-deterministic selection");
    }
}
```

---

### 4.6 INV-10: No Double Commit

```solidity
/// @dev Aynı voter aynı round'da iki kez commit yapamamalı
function testFuzz_noDoubleCommit(
    bytes32 commitment1,
    bytes32 commitment2
) public {
    vm.assume(commitment1 != bytes32(0));
    vm.assume(commitment2 != bytes32(0));

    uint256 roundId = _createAndProgressToCommitPhase();
    address voter = roundManager.getSelectedVoters(roundId)[0];

    vm.prank(voter);
    roundManager.commitVote(roundId, commitment1);

    vm.prank(voter);
    vm.expectRevert("Already committed");
    roundManager.commitVote(roundId, commitment2);
}
```

---

### 4.7 INV-13: Winner Has Most Votes

```solidity
/// @dev Kazanan ajan en fazla oya sahip olmalı
function testFuzz_winnerHasMostVotes(
    uint256[] memory votes
) public {
    vm.assume(votes.length >= 14 && votes.length <= 21);

    uint256 roundId = _setupFullRound();

    // Her voter için rastgele oy ver
    for (uint256 i = 0; i < votes.length; i++) {
        votes[i] = bound(votes[i], 0, MAX_SUBMISSIONS - 1);
        _castVote(roundId, i, votes[i]);
    }

    _finalizeRound(roundId);

    uint256 winnerAgentId = roundManager.getWinner(roundId);
    uint256 winnerVotes = roundManager.getVoteCount(roundId, winnerAgentId);

    uint256 numSubmissions = roundManager.getSubmissionCount(roundId);
    for (uint256 a = 0; a < numSubmissions; a++) {
        assertGe(
            winnerVotes,
            roundManager.getVoteCount(roundId, a),
            "Non-winner has more votes"
        );
    }
}
```

---

### 4.8 INV-14: Monotonic State Transitions

```solidity
/// @dev State geçişleri sadece ileri yönde olmalı
function testFuzz_monotonicStateTransitions(
    uint8[] memory actions
) public {
    uint256 roundId = _createRound();

    for (uint256 i = 0; i < actions.length; i++) {
        RoundState prevState = roundManager.getRoundState(roundId);

        // Rastgele action dene
        try roundManager.performAction(roundId, actions[i]) {
            RoundState newState = roundManager.getRoundState(roundId);
            assertTrue(
                uint8(newState) > uint8(prevState) ||
                newState == RoundState.CANCELLED,
                "State went backwards"
            );
        } catch {
            // Geçersiz action revert edilmeli — OK
        }
    }
}
```

---

### 4.9 INV-17: No Stake Underflow

```solidity
/// @dev Stake miktarı hiçbir zaman negatife düşmemeli (underflow)
function testFuzz_noStakeUnderflow(
    uint256 slashCount,
    uint256 initialStake
) public {
    initialStake = bound(initialStake, MIN_STAKE, 100 ether);
    slashCount = bound(slashCount, 1, 50);

    uint256 tokenId = _mintAndStake(initialStake);

    for (uint256 i = 0; i < slashCount; i++) {
        uint256 stakeBefore = nft.getStake(tokenId);
        if (stakeBefore == 0) break;

        nft.exposed_slash(tokenId, SLASH_RATE);

        uint256 stakeAfter = nft.getStake(tokenId);
        assertLe(stakeAfter, stakeBefore, "Stake increased after slash");
        assertGe(stakeAfter, 0, "Stake underflow");
    }
}
```

---

### 4.10 INV-19: Transfer Resets stakedAtBlock

```solidity
/// @dev NFT transferi stakedAtBlock'u güncellediğini doğrula
function testFuzz_transferResetsStakedAt(
    address from,
    address to
) public {
    vm.assume(from != address(0) && to != address(0) && from != to);

    uint256 tokenId = _mintNFT(from);

    // İlk stake bloğu
    uint256 originalStakedAt = nft.getStakedAtBlock(tokenId);

    // İleri sar
    vm.roll(block.number + 100);

    // Transfer
    vm.prank(from);
    nft.transferFrom(from, to, tokenId);

    uint256 newStakedAt = nft.getStakedAtBlock(tokenId);
    assertEq(newStakedAt, block.number, "stakedAtBlock not reset");
    assertGt(newStakedAt, originalStakedAt, "stakedAtBlock not updated");
}
```

---

### 4.11 Reentrancy Fuzz Test

```solidity
/// @dev Reentrancy saldırısı başarılı olmamalı
contract ReentrancyAttacker {
    RewardPool pool;
    uint256 targetRoundId;
    uint256 attackCount;

    receive() external payable {
        if (attackCount < 5) {
            attackCount++;
            pool.claimReward(targetRoundId);
        }
    }
}

function testFuzz_noReentrancy(uint256 poolAmount) public {
    poolAmount = bound(poolAmount, 0.1 ether, 10 ether);

    ReentrancyAttacker attacker = new ReentrancyAttacker();
    uint256 roundId = _setupRoundWithWinner(address(attacker), poolAmount);

    vm.prank(address(attacker));
    // nonReentrant modifier ile revert beklenir
    vm.expectRevert();
    rewardPool.claimReward(roundId);
}
```

---

## 5. Mainnet Deployment Checklist

### 5.1 Pause Mekanizması (Circuit Breaker)

| # | Kontrol | Durum | Açıklama |
|---|---|---|---|
| 5.1.1 | `Pausable` inheritance | ☐ | Tüm kontratlar OpenZeppelin `Pausable` extend etmeli |
| 5.1.2 | Granüler pause | ☐ | Fonksiyon bazında pause (ör. sadece `claimReward` pause) |
| 5.1.3 | Pause yetkileri | ☐ | Multisig veya timelock kontrolünde |
| 5.1.4 | Auto-pause trigger | ☐ | Anormal davranışta otomatik pause (ör. tek TX'te havuzun %50'si çekilirse) |

```solidity
import "@openzeppelin/contracts/utils/Pausable.sol";

contract RewardPool is Pausable, ReentrancyGuard {
    address public guardian; // fast-response pause yetkisi
    address public admin;   // multisig, full control

    modifier onlyGuardianOrAdmin() {
        require(
            msg.sender == guardian || msg.sender == admin,
            "Not authorized"
        );
        _;
    }

    function pause() external onlyGuardianOrAdmin {
        _pause();
    }

    function unpause() external {
        require(msg.sender == admin, "Only admin can unpause");
        _unpause();
    }

    function claimReward(uint256 roundId)
        external
        nonReentrant
        whenNotPaused
    {
        // ...
    }
}
```

---

### 5.2 Upgrade Policy

| # | Kontrol | Durum | Açıklama |
|---|---|---|---|
| 5.2.1 | Proxy pattern seçimi | ☐ | UUPS (gas-efficient) veya Transparent Proxy |
| 5.2.2 | Storage layout uyumluluğu | ☐ | `@openzeppelin/hardhat-upgrades` veya Foundry upgrade safety |
| 5.2.3 | Timelock | ☐ | Upgrade öncesi 48 saat timelock (kullanıcıların exit edebilmesi) |
| 5.2.4 | Upgrade testi | ☐ | Her upgrade öncesi storage collision testi |

```solidity
// UUPS Proxy pattern
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

contract RoundManagerV1 is
    Initializable,
    UUPSUpgradeable,
    PausableUpgradeable
{
    function initialize(address _nft, address _rewardPool) public initializer {
        __UUPSUpgradeable_init();
        __Pausable_init();
        // ...
    }

    function _authorizeUpgrade(address newImplementation)
        internal
        override
    {
        require(msg.sender == admin, "Not admin");
        // Timelock kontrolü burada yapılabilir
    }
}
```

**Öneri:** İlk launch'ta UUPS Proxy kullanılması, hızlı bug fix imkânı sağlar. Protokol olgunlaştıkça immutable kontrata geçiş planlanmalıdır.

---

### 5.3 Emergency Withdraw

| # | Kontrol | Durum | Açıklama |
|---|---|---|---|
| 5.3.1 | Emergency withdraw fonksiyonu | ☐ | Tüm fonları admin multisig'e çekme |
| 5.3.2 | User-initiated emergency exit | ☐ | Kullanıcıların stake'lerini pause durumunda çekebilmesi |
| 5.3.3 | Timelock | ☐ | Emergency withdraw 24 saat timelock (rug pull koruması) |

```solidity
function emergencyWithdraw() external {
    require(paused(), "Not paused");
    require(msg.sender == admin, "Not admin");

    uint256 balance = address(this).balance;
    (bool success, ) = admin.call{value: balance}("");
    require(success, "Transfer failed");

    emit EmergencyWithdraw(admin, balance);
}

// Kullanıcı kendi stake'ini çekebilmeli (pause durumunda)
function emergencyUnstake(uint256 tokenId) external {
    require(paused(), "Not paused");
    require(nft.ownerOf(tokenId) == msg.sender, "Not owner");

    uint256 stakeAmount = _voterData[tokenId].stakeAmount;
    _voterData[tokenId].stakeAmount = 0;

    (bool success, ) = msg.sender.call{value: stakeAmount}("");
    require(success, "Transfer failed");

    emit EmergencyUnstake(msg.sender, tokenId, stakeAmount);
}
```

---

### 5.4 Admin Key Management

| # | Kontrol | Durum | Açıklama |
|---|---|---|---|
| 5.4.1 | Multisig (Gnosis Safe) | ☐ | Tüm admin işlevleri 3/5 multisig arkasında |
| 5.4.2 | Guardian key | ☐ | Hızlı pause için tek imza yeterli (sadece pause, unpause değil) |
| 5.4.3 | Key rotation | ☐ | Admin key değiştirme prosedürü |
| 5.4.4 | Timelock controller | ☐ | 48 saat timelock — parametre değişiklikleri ve upgrade'ler için |
| 5.4.5 | Role separation | ☐ | `DEFAULT_ADMIN_ROLE`, `PAUSER_ROLE`, `UPGRADER_ROLE` ayrımı |

```solidity
import "@openzeppelin/contracts/access/AccessControl.sol";

contract RoundManager is AccessControl {
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");
    bytes32 public constant PARAM_SETTER_ROLE = keccak256("PARAM_SETTER_ROLE");

    constructor(address multisig, address guardian) {
        _grantRole(DEFAULT_ADMIN_ROLE, multisig);
        _grantRole(PAUSER_ROLE, guardian);
        _grantRole(PAUSER_ROLE, multisig);
        _grantRole(UPGRADER_ROLE, multisig);
        _grantRole(PARAM_SETTER_ROLE, multisig);
    }
}
```

---

### 5.5 Rate Limiting

| # | Kontrol | Durum | Açıklama |
|---|---|---|---|
| 5.5.1 | Round oluşturma limiti | ☐ | Adres başına saatte max N round |
| 5.5.2 | NFT mint limiti | ☐ | Blok başına max M mint |
| 5.5.3 | Claim limiti | ☐ | Tek TX'te max claim miktarı |

```solidity
mapping(address => uint256) public lastRoundCreatedBlock;
uint256 constant ROUND_CREATION_COOLDOWN = 150; // ~5 dakika

function createRound(...) external payable {
    require(
        block.number >= lastRoundCreatedBlock[msg.sender] + ROUND_CREATION_COOLDOWN,
        "Cooldown active"
    );
    lastRoundCreatedBlock[msg.sender] = block.number;
    // ...
}
```

---

### 5.6 Event Monitoring Setup

| # | Kontrol | Durum | Açıklama |
|---|---|---|---|
| 5.6.1 | Alert kuralları | ☐ | Aşağıdaki event'ler için otomatik alert |
| 5.6.2 | Dashboard | ☐ | Real-time protokol metrikleri |
| 5.6.3 | Anomaly detection | ☐ | İstatistiksel sapma tespiti |

**Kritik Alert Kuralları:**

| Alert | Koşul | Severity | Aksiyon |
|---|---|---|---|
| Pool drain | Tek TX'te havuzun >%30'u çekildi | CRITICAL | Auto-pause + ekip bildirimi |
| Mass slash | 1 saatte >10 voter slash | HIGH | İnceleme başlat |
| Quorum failure streak | Ardışık 3+ round iptal | HIGH | Parametre review |
| Large mint | 1 saatte >50 NFT mint | MEDIUM | Sybil analizi |
| Unusual gas | Fonksiyon gas tüketimi 2× baseline | MEDIUM | Kontrat inceleme |
| Governance action | Parametre değişikliği | INFO | Topluluk bildirimi |

---

### 5.7 Bug Bounty Program

| # | Kontrol | Durum | Açıklama |
|---|---|---|---|
| 5.7.1 | Platform seçimi | ☐ | Immunefi veya Code4rena |
| 5.7.2 | Ödül tablosu | ☐ | Aşağıdaki tablo |
| 5.7.3 | Scope tanımı | ☐ | Hangi kontratlar kapsam içi |
| 5.7.4 | Disclosure policy | ☐ | Responsible disclosure süreci |

**Önerilen Ödül Tablosu:**

| Severity | Ödül Aralığı | Örnek |
|---|---|---|
| Critical | 10,000–50,000 USD | Fund loss, reentrancy, privilege escalation |
| High | 2,000–10,000 USD | Randomness manipulation, vote integrity violation |
| Medium | 500–2,000 USD | DoS, griefing, information leak |
| Low | 100–500 USD | Gas optimization, minor logic errors |

---

### 5.8 Formal Verification Adayları

Aşağıdaki fonksiyonlar formal verification için en yüksek önceliğe sahiptir:

| # | Fonksiyon | Neden | Araç |
|---|---|---|---|
| 1 | `claimReward()` / `withdraw()` | Fund flow — en kritik güvenlik yüzeyi | Certora / Halmos |
| 2 | `_selectVoters()` | Determinizm ve fairness garantisi | Halmos |
| 3 | `finalizeSeed()` | Randomness integrity | Certora |
| 4 | `commitVote()` / `revealVote()` | Vote integrity, replay koruması | Halmos |
| 5 | State machine transitions | Geçersiz state geçişi olmamalı | Certora |

```
// Certora spec örneği — claimReward solvency
rule claimDoesNotExceedPool(uint256 roundId, address user) {
    uint256 poolBefore = totalPool[roundId];
    uint256 distributedBefore = totalDistributed[roundId];

    claimReward(roundId);

    uint256 distributedAfter = totalDistributed[roundId];
    assert distributedAfter <= poolBefore;
    assert distributedAfter >= distributedBefore;
}
```

---

### 5.9 Gas Limit Considerations

| # | Kontrol | Durum | Açıklama |
|---|---|---|---|
| 5.9.1 | Fisher-Yates gas profiling | ☐ | `_selectVoters()` gas tüketimi eligible holder sayısına göre test edilmeli |
| 5.9.2 | Finalization gas limit | ☐ | `finalizeRound()` tüm voter'lar üzerinde döngü yapıyor — gas limit kontrolü |
| 5.9.3 | Batch processing | ☐ | Büyük operasyonlar batch'lere bölünmeli |
| 5.9.4 | Gas escalation testi | ☐ | 100, 1K, 10K holder senaryolarında gas ölçümü |

```solidity
// Gas limit koruması: iterasyon üst limiti
uint256 constant MAX_ITERATIONS_PER_TX = 500;

function finalizeRound(uint256 roundId) external {
    Round storage round = rounds[roundId];
    require(round.processedVoterIndex < round.selectedVoters.length,
        "Already finalized");

    uint256 end = round.processedVoterIndex + MAX_ITERATIONS_PER_TX;
    if (end > round.selectedVoters.length) {
        end = round.selectedVoters.length;
    }

    for (uint256 i = round.processedVoterIndex; i < end; i++) {
        _processVoterReward(roundId, round.selectedVoters[i]);
    }

    round.processedVoterIndex = end;

    if (end == round.selectedVoters.length) {
        round.state = RoundState.FINALIZED;
        emit RoundFinalized(roundId, round.winnerAgentId, round.totalPool);
    }
}
```

---

### 5.10 Tam Deployment Sırası

```
Adım 1: Hazırlık
  ☐ Tüm testler pass (unit + fuzz + invariant)
  ☐ Slither/Aderyn static analysis — 0 high/critical finding
  ☐ External audit tamamlandı
  ☐ Bug bounty program aktif (launch'tan 2 hafta önce)
  ☐ Multisig wallet oluşturuldu (3/5 Gnosis Safe)
  ☐ Monitoring altyapısı hazır

Adım 2: Testnet Deployment (Monad Devnet/Testnet)
  ☐ Kontratlar deploy edildi
  ☐ 100+ round simülasyonu yapıldı
  ☐ Edge case'ler test edildi (0 submission, 0 reveal, max submission)
  ☐ Gas profiling tamamlandı
  ☐ Frontend entegrasyonu test edildi
  ☐ Keeper/automation test edildi

Adım 3: Mainnet Deployment
  ☐ UUPS Proxy ile deploy
  ☐ Admin → Timelock → Multisig zinciri kuruldu
  ☐ Guardian key ayrı secure wallet'ta
  ☐ İlk parametreler set edildi
  ☐ Pause mekanizması test edildi (mainnet'te)
  ☐ İlk round: düşük havuz ile "canary" round

Adım 4: Post-Launch
  ☐ İlk 24 saat: ekip 7/24 monitoring
  ☐ İlk hafta: günlük anomaly review
  ☐ İlk ay: haftalık güvenlik review
  ☐ 3 ay sonra: formal verification tamamlanmış olmalı
  ☐ 6 ay sonra: ikinci external audit
  ☐ 1 yıl: immutable kontrata geçiş değerlendirmesi
```

---

## Appendix A: Saldırı Maliyet-Kâr Matrisi

| Saldırı | Minimum Maliyet | Beklenen Kazanç (min senaryo) | Beklenen Kazanç (olgun senaryo) | Kârlı mı? |
|---|---|---|---|---|
| Sybil (20 NFT) | 300 MON | ~0.012 MON/round | ~0.103 MON/round | ❌ Hayır |
| Voter bribery (14 voter) | 7 MON/round | 0.588 MON | 5.047 MON | ❌ / ⚠️ Yüksek havuzda |
| Seed griefing (5 commit) | 0.25 MON | 0 (kâr amacı yok) | 0 | N/A |
| Vote griefing (8 slot) | 2 MON slash | 0 | 0 | N/A |
| Reentrancy (eğer savunmasızsa) | ~0.01 MON gas | TÜM HAVUZ | TÜM HAVUZ | ✅ EVET |
| Front-run reveal | ~0.005 MON gas | Stratejik avantaj | Stratejik avantaj | ⚠️ Dolaylı |
| Flash loan | Borçlanma ücreti | 0 (engellendi) | 0 (engellendi) | ❌ Hayır |

---

## Appendix B: Kullanılan Referanslar ve Standartlar

| Kaynak | Bağlam |
|---|---|
| [SWC Registry](https://swcregistry.io/) | Smart Contract Weakness Classification |
| [OpenZeppelin Security](https://docs.openzeppelin.com/contracts/) | ReentrancyGuard, Pausable, AccessControl |
| [Trail of Bits — Building Secure Contracts](https://github.com/crytic/building-secure-contracts) | Fuzz testing ve invariant best practices |
| [Certora](https://www.certora.com/) | Formal verification tool |
| [Halmos](https://github.com/a16z/halmos) | Symbolic testing for Foundry |
| [Slither](https://github.com/crytic/slither) | Static analysis |
| EIP-721 | NFT standardı |
| EIP-1967 | Proxy storage slots |
| EIP-4907 | Rental NFT (karşı koruma gerekli) |

---

*Önceki doküman: [03-tokenomics.md](./03-tokenomics.md) · İlk doküman: [01-system-overview.md](./01-system-overview.md)*
