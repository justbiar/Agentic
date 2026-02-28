# Agentic Protocol — Rastgelelik ve Voter Seçim Mekanizması

> **Versiyon:** 0.1-draft · **Bağımlılık:** [01-system-overview.md](./01-system-overview.md)

---

## 1. Problem Tanımı

Her oylama turunda `VOTERS_PER_ROUND = 21` voter'ın, tüm eligible NFT holder'lar arasından **manipülasyona dirençli** ve **on-chain doğrulanabilir** bir şekilde seçilmesi gerekir.

**Tehdit modeli:**
- **Proposer bias:** Blok üreticisi `prevrandao` veya `blockhash` değerlerini kendi lehine manipüle edebilir.
- **Last-block attack:** Son blokta reveal yapmayarak seed'i etkileme girişimi.
- **Bribery/collusion:** Voter'ların seed commit'lerini koordineli şekilde manipüle etmesi.
- **Sybil attack:** Birden fazla NFT ile seçilme olasılığını artırma girişimi.

---

## 2. Üç Seçenek Analizi

### 2.1 Seçenek (i): Saf Commit-Reveal RANDAO

#### Akış

```
Blok B₀: VOTER_SELECTION fazı başlar
  │
  ├─ Blok B₀ → B₀+15: SEED COMMIT
  │   NFT holder'lar seed commit gönderir:
  │     commitHash = keccak256(abi.encodePacked(secretSeed, msg.sender, roundId))
  │   Minimum K commit gerekli (K ≥ 5)
  │
  ├─ Blok B₀+15 → B₀+30: SEED REVEAL
  │   Committer'lar secretSeed'lerini açıklar.
  │   combinedSeed = XOR(revealedSeed₁, revealedSeed₂, ..., revealedSeedₙ)
  │   finalSeed = keccak256(abi.encodePacked(combinedSeed, roundId))
  │
  └─ finalSeed kullanılarak voter seçimi yapılır.
```

#### Manipülasyon Analizi

| Vektör | Risk Seviyesi | Açıklama |
|---|---|---|
| Proposer bias | **Düşük** | prevrandao kullanılmıyor, tamamen katılımcı seed'lerine bağlı. |
| Last-block attack | **Orta-Yüksek** | Son revealer, kendi seed'ini açıklamamayı seçerek final seed'i etkileyebilir. Çünkü diğerlerinin reveal'larını görmüş durumdadır. |
| Bribery | **Orta** | Seed commit eden kişiler koordineli hareket edebilir ama commit-reveal bu riski azaltır. |
| Non-reveal griefing | **Yüksek** | Committer reveal yapmayı reddedebilir. Sonuç: seed hesaplanamaz veya kalan reveal'larla devam edilir (güvenlik düşer). |

#### Griefing Çözümü

- Seed commit ile birlikte `SEED_DEPOSIT = 0.05 MON` yatırılır.
- Reveal yapmazsa deposit slash edilir ve treasury'ye aktarılır.
- Minimum reveal sayısı sağlanamazsa round `CANCELLED` olur.

#### Gas Tahmini

| İşlem | Gas (tahmini) |
|---|---|
| `commitSeed()` | ~55,000 |
| `revealSeed()` | ~65,000 |
| XOR hesaplama (n reveal) | ~5,000 × n |
| **Toplam (n=10 committer)** | **~170,000** |

---

### 2.2 Seçenek (ii): Hybrid — Commit-Reveal + prevrandao + blockhash (ÖNERİLEN)

#### Akış

```
Blok B₀: VOTER_SELECTION fazı başlar (30 blok)
  │
  ├─ Blok B₀ → B₀+15: SEED COMMIT (15 blok, ~30 saniye)
  │   İsteğe bağlı: NFT holder'lar seed commit gönderir.
  │     commitHash = keccak256(abi.encodePacked(secretSeed, msg.sender, roundId))
  │   Not: Commit zorunlu değil, ancak commit edenler seed'e katkı sağlar.
  │
  ├─ Blok B₀+15 → B₀+25: SEED REVEAL (10 blok, ~20 saniye)
  │   Committer'lar secretSeed'lerini açıklar.
  │   xorOfReveals = XOR(revealedSeed₁, ..., revealedSeedₙ)
  │
  ├─ Blok B₀+25: SEED FİNALİZASYON
  │   Hiç reveal yoksa (fallback):
  │     finalSeed = keccak256(abi.encodePacked(prevrandao, roundId, blockhash(B₀)))
  │   En az 1 reveal varsa:
  │     finalSeed = keccak256(abi.encodePacked(xorOfReveals, prevrandao, roundId))
  │
  └─ Blok B₀+25 → B₀+30: Voter seçimi yapılır ve sonuç event ile yayınlanır.
```

#### Neden Hybrid?

Üç bağımsız entropi kaynağının birleştirilmesi, tek bir kaynağın manipüle edilmesiyle sonucun kontrol edilmesini matematiksel olarak engeller:

```
finalSeed = keccak256(abi.encodePacked(
    xorOfReveals,   // katılımcı entropisi — proposer kontrol edemez
    prevrandao,      // validator entropisi — katılımcılar kontrol edemez
    roundId          // round-specific nonce — replay koruması
))
```

**Güvenlik argümanı:** Seed'i manipüle etmek için saldırganın hem tüm commit-reveal katılımcılarını **hem de** blok proposer'ı kontrol etmesi gerekir. Bu, pratik olarak çok maliyetli bir saldırıdır.

#### Manipülasyon Analizi

| Vektör | Risk Seviyesi | Açıklama |
|---|---|---|
| Proposer bias | **Düşük** | prevrandao tek başına seed'i belirleyemez; xorOfReveals ile karıştırılır. Proposer, prevrandao'yu 1 bit kaydırabilir ama xorOfReveals'ı bilemez. |
| Last-block attack | **Düşük-Orta** | Son revealer kendi seed'ini saklayabilir ama prevrandao bileşeni nedeniyle final seed hâlâ tahmin edilemez. Ayrıca reveal yapmazsa deposit kaybeder. |
| Bribery | **Düşük** | Tüm committer'ları ve proposer'ı aynı anda rüşvetle kontrol etmek pratik değil. |
| Non-reveal griefing | **Çok Düşük** | Hiç kimse reveal yapmasa bile fallback mekanizması devreye girer. Deposit kaybı caydırıcıdır. |

#### Griefing Çözümü

1. **Deposit:** Seed commit ile birlikte `SEED_DEPOSIT = 0.05 MON`.
2. **Slash:** Reveal yapmayanın deposit'i slash edilir.
3. **Fallback:** Sıfır reveal durumunda `prevrandao + roundId + blockhash` kullanılır (düşürülmüş güvenlik seviyesi, ama çalışmaya devam eder).
4. **Timeout:** Reveal süresi dolduğunda otomatik finalizasyon.

#### Gas Tahmini

| İşlem | Gas (tahmini) |
|---|---|
| `commitSeed()` | ~55,000 |
| `revealSeed()` | ~65,000 |
| `finalizeSeed()` (XOR + keccak256) | ~35,000 |
| Voter seçimi (21 voter, Fisher-Yates) | ~120,000 |
| **Toplam (5 committer durumu)** | **~335,000** |

---

### 2.3 Seçenek (iii): VRF Adapter (Chainlink VRF Tarzı)

#### Akış

```
Blok B₀: VOTER_SELECTION fazı başlar
  │
  ├─ Blok B₀: RoundManager, VRFAdapter.requestRandomness(roundId) çağırır.
  │   VRF oracle'ına request gönderilir.
  │
  ├─ Blok B₀+5 → B₀+25: Oracle yanıtı beklenir.
  │   VRFAdapter.fulfillRandomness(roundId, randomWord) callback alır.
  │   finalSeed = randomWord
  │
  └─ Blok B₀+25 → B₀+30: Voter seçimi yapılır.
```

#### Manipülasyon Analizi

| Vektör | Risk Seviyesi | Açıklama |
|---|---|---|
| Proposer bias | **Çok Düşük** | VRF kriptografik ispat sağlar; proposer seed'i etkileyemez. |
| Last-block attack | **Yok** | Tek bir oracle yanıtı vardır. |
| Bribery | **Çok Düşük** | Oracle operatörü rüşvetle kontrol edilmezse risk minimumdur. |
| Oracle liveness | **Orta-Yüksek** | Oracle yanıt vermezse round askıda kalır. Monad'da VRF oracle mevcut olmayabilir. |

#### Griefing Çözümü

- Timeout: Oracle `B₀+25`'e kadar yanıt vermezse fallback'e geçilir (hybrid seed).
- Oracle incentive: LINK veya native token ödeme.

#### Gas Tahmini

| İşlem | Gas (tahmini) |
|---|---|
| `requestRandomness()` | ~100,000 |
| `fulfillRandomness()` (callback) | ~200,000 |
| Voter seçimi | ~120,000 |
| **Toplam** | **~420,000** |

**Dezavantajlar:**
- Monad'da Chainlink VRF veya eşdeğeri henüz mevcut olmayabilir.
- Dış bağımlılık (oracle liveness riski).
- Daha yüksek maliyet (oracle fee + gas).

---

## 3. Seçenek Karşılaştırma Tablosu

| Kriter | (i) Saf RANDAO | (ii) Hybrid ✅ | (iii) VRF |
|---|---|---|---|
| Manipülasyon direnci | Orta | **Yüksek** | Çok Yüksek |
| Griefing direnci | Düşük | **Yüksek** | Yüksek |
| Oracle bağımlılığı | Yok | **Yok** | Var |
| Gas maliyeti | Düşük | **Orta** | Yüksek |
| Monad uyumluluğu | Tam | **Tam** | Belirsiz |
| Karmaşıklık | Düşük | **Orta** | Orta |
| Fallback mekanizması | Zayıf | **Güçlü** | Orta |

**Öneri:** Seçenek (ii) Hybrid yaklaşım önerilir. Oracle bağımlılığı yoktur, güçlü fallback mekanizmasına sahiptir ve manipülasyon direnci pratik ihtiyaçlar için yeterlidir.

---

## 4. Önerilen Tasarım: Hybrid (Seçenek ii) — Detay

### 4.1 Zamanlama

```
VOTER_SELECTION fazı: 30 blok (60 saniye)
├── Seed Commit:     Blok 0 → 15  (30 saniye)
├── Seed Reveal:     Blok 15 → 25 (20 saniye)
└── Voter Selection: Blok 25 → 30 (10 saniye)
```

### 4.2 Seed Finalizasyon Algoritması

```solidity
function finalizeSeed(uint256 roundId) external {
    Round storage round = rounds[roundId];
    require(block.number >= round.voterSelectionStart + 25, "Too early");
    require(round.state == RoundState.VOTER_SELECTION, "Invalid state");

    bytes32 xorSeed = bytes32(0);
    uint256 revealCount = 0;

    for (uint256 i = 0; i < round.seedCommitters.length; i++) {
        address committer = round.seedCommitters[i];
        SeedCommit storage sc = round.seedCommits[committer];
        if (sc.revealed) {
            xorSeed ^= sc.revealedSeed;
            revealCount++;
        } else {
            _slashSeedDeposit(committer, roundId);
        }
    }

    bytes32 finalSeed;
    if (revealCount > 0) {
        finalSeed = keccak256(abi.encodePacked(
            xorSeed,
            block.prevrandao,
            roundId
        ));
    } else {
        finalSeed = keccak256(abi.encodePacked(
            block.prevrandao,
            roundId,
            blockhash(round.voterSelectionStart)
        ));
        emit FallbackSeedUsed(roundId);
    }

    round.seed = finalSeed;
    _selectVoters(roundId, finalSeed);
}
```

---

## 5. Voter Seçim Algoritması

### 5.1 Fisher-Yates (Knuth) Shuffle — O(k) Seçim

n holder arasından k voter seçmek için tam shuffle yerine **partial Fisher-Yates** kullanılır. Yalnızca ilk k eleman shuffle edilir, bu da O(k) karmaşıklık sağlar.

#### Matematiksel Arka Plan

Fisher-Yates shuffle, her pozisyon `i` için `[i, n-1]` aralığından rastgele bir pozisyon `j` seçer ve `arr[i]` ile `arr[j]`'yi takas eder. İlk k eleman shuffle edildikten sonra, bu k eleman uniform rastgele bir k-permütasyondur.

**Olasılık kanıtı:** Her holder'ın seçilme olasılığı:

```
P(holderᵢ seçilir) = k/n

Çünkü:
- P(1. pozisyonda seçilir) = 1/n
- P(2. pozisyonda seçilir | 1.'de seçilmedi) = 1/(n-1) × (n-1)/n birleşik olasılığa katkı
- ...

Toplam olasılık = 1 - ∏ⱼ₌₀ᵏ⁻¹ (n-1-j)/(n-j) = 1 - (n-k)/n = k/n
```

Her holder eşit olasılıkla seçilir, bu da adaleti garanti eder.

### 5.2 Pseudocode

```solidity
function _selectVoters(uint256 roundId, bytes32 seed) internal {
    Round storage round = rounds[roundId];

    address[] memory holders = _getEligibleHolders(round.snapshotBlock);
    uint256 n = holders.length;
    uint256 k = VOTERS_PER_ROUND;

    require(n >= k, "Not enough eligible holders");

    // Deterministik sıralama: token ID ascending
    _sortByTokenId(holders);

    address[] memory selectedVoters = new address[](k);

    for (uint256 i = 0; i < k; i++) {
        // Her iterasyonda yeni rastgele index türet
        uint256 randomIndex = uint256(keccak256(
            abi.encodePacked(seed, i)
        )) % (n - i);

        // Swap: holders[i] <-> holders[i + randomIndex]
        uint256 swapIdx = i + randomIndex;
        (holders[i], holders[swapIdx]) = (holders[swapIdx], holders[i]);

        selectedVoters[i] = holders[i];
    }

    round.selectedVoters = selectedVoters;
    emit VotersSelected(roundId, selectedVoters, seed);
}
```

### 5.3 Deterministik Sıralama

Voter seçiminin herkes tarafından doğrulanabilir olması için başlangıç dizisinin deterministik olması şarttır:

1. Snapshot bloğundaki tüm eligible NFT holder'lar alınır.
2. Token ID'ye göre artan sırada sıralanır.
3. Bu sıralı dizi üzerinde Fisher-Yates uygulanır.

Herkes aynı seed ve aynı sıralı diziyle başladığı için aynı sonuca ulaşır → **on-chain doğrulanabilirlik**.

### 5.4 Gas Optimizasyonu

NFT holder sayısı (`n`) büyüdükçe on-chain sıralama ve shuffle maliyeti artar:

| n (holder sayısı) | Gas tahmini (k=21) |
|---|---|
| 100 | ~120,000 |
| 1,000 | ~350,000 |
| 10,000 | ~2,500,000 |
| 50,000+ | Block gas limit riski |

**Eşik:** `n > 10,000` durumunda off-chain hesaplama + Merkle proof yaklaşımına geçiş önerilir:
1. Off-chain: seed ile voter seçimi hesaplanır.
2. Merkle tree oluşturulur (yaprak = seçilen voter adresi).
3. Merkle root on-chain'e gönderilir.
4. Seçilen voter'lar Merkle proof ile kendilerini doğrular.

---

## 6. Sybil ve Transfer Koruması

### 6.1 Stake Snapshot Mekanizması

Sybil saldırısı ve NFT transferi ile manipülasyonu engellemek için:

```
Round oluşturulduğunda (CREATED):
  snapshotBlock = block.number
  
Eligible voter olma koşulları (snapshot anında):
  1. AgentVoterNFT sahibi olmak
  2. stakeAmount >= MIN_STAKE (5 MON)
  3. stakedAtBlock <= snapshotBlock - MIN_STAKE_DURATION (1500 blok)
```

### 6.2 Transfer Hook

```solidity
function _beforeTokenTransfer(
    address from,
    address to,
    uint256 tokenId
) internal override {
    super._beforeTokenTransfer(from, to, tokenId);
    
    if (from != address(0) && to != address(0)) {
        _voterData[tokenId].stakedAtBlock = block.number;
        emit NFTTransferred(tokenId, from, to);
    }
}
```

**Sonuç:** NFT transfer edildikten sonra alıcının `MIN_STAKE_DURATION` (1500 blok, ~50 dakika) beklemesi gerekir. Bu, son dakika NFT satın alarak voter seçimine katılma girişimlerini engeller.

### 6.3 Birden Fazla NFT Riski

Bir adres birden fazla NFT mint edebilir, ancak:
- Her NFT için `NFT_PRICE` (10 MON) + `MIN_STAKE` (5 MON) = 15 MON maliyeti vardır.
- Seçilme olasılığı `k/n` ile doğru orantılıdır; 2 NFT ile olasılık sadece `2k/n` olur.
- Oy ağırlığı NFT sayısıyla değil, 1 voter = 1 oy ile çalışır.
- Ekonomik olarak saldırı maliyeti, beklenen ödülden çok daha yüksektir.

---

## 7. Özet: Önerilen Konfigürasyon

| Parametre | Değer |
|---|---|
| Mekanizma | Hybrid (commit-reveal + prevrandao) |
| Seed commit süresi | 15 blok (~30 saniye) |
| Seed reveal süresi | 10 blok (~20 saniye) |
| Voter seçim süresi | 5 blok (~10 saniye) |
| Seed deposit | 0.05 MON |
| Minimum reveal | 0 (fallback mevcut), ideal ≥ 3 |
| Fisher-Yates | O(k) partial shuffle, k = 21 |
| Deterministik sıralama | Token ID ascending |
| Sybil koruması | Stake snapshot (MIN_STAKE = 5 MON, MIN_STAKE_DURATION = 1500 blok) |
| Transfer koruması | Transfer hook ile stakedAtBlock sıfırlama |
| Scalability eşiği | n > 10,000 → Merkle proof yaklaşımı |

---

*Önceki doküman: [01-system-overview.md](./01-system-overview.md) · Sonraki doküman: [03-tokenomics.md](./03-tokenomics.md)*
