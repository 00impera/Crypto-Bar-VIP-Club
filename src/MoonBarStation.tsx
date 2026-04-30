import React, { useState, useRef, useEffect } from "react";
import { ConnectButton, useActiveAccount, BuyWidget } from "thirdweb/react";
import {
  createThirdwebClient, defineChain, getContract,
  prepareContractCall, readContract, prepareTransaction,
  NATIVE_TOKEN_ADDRESS,
} from "thirdweb";
import { useSendTransaction } from "thirdweb/react";
import toast from "react-hot-toast";

// ── Contract addresses ──────────────────────────────────────────────
const GAS_BADGE_NFT    = "0x4eA9a801e08f9fD15A56132FD17aFE12b58E8213";
const GAS_SYSTEM       = "0xF5fE634114751Ef4E71799f3dD4491223416E5df";
const MOCK_ORACLE      = "0xA7E859672013d5D0605dE5002115BE4e5a3340E0";
const JOKER777_SLOT    = "0xE538Abc2a84e51b68d7EE84d8b10E3DF8F9Cf968";

// ── Real ABI – GasBadgeNFT ─────────────────────────────────────────
const gasBadgeNftAbi = [
  {"inputs":[{"internalType":"string","name":"_hiddenURI","type":"string"}],"stateMutability":"nonpayable","type":"constructor"},
  {"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"badgeOf","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"hiddenURI","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"uint256","name":"","type":"uint256"}],"name":"isRevealed","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"membershipContract","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"address","name":"to","type":"address"}],"name":"mintHidden","outputs":[{"internalType":"uint256","name":"tokenId","type":"uint256"}],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[],"name":"name","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"uint256","name":"tokenId","type":"uint256"},{"internalType":"string","name":"_uri","type":"string"}],"name":"revealForMember","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[{"internalType":"string","name":"_u","type":"string"}],"name":"setHiddenURI","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[{"internalType":"address","name":"_m","type":"address"}],"name":"setMembershipContract","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[],"name":"symbol","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"uint256","name":"tokenId","type":"uint256"}],"name":"tokenURI","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"totalSupply","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
] as const;

// ── Real ABI – MonadMembershipVaultGas ────────────────────────────
const gasSystemAbi = [
  {"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"acceptedTokens","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"address","name":"token","type":"address"}],"name":"buyMembership","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[],"name":"claimCooldown","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"claimGas","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[{"internalType":"address","name":"token","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"deposit","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[],"name":"gasPerClaim","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"getTokenList","outputs":[{"internalType":"address[]","name":"","type":"address[]"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"address","name":"user","type":"address"}],"name":"isMember","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"lastClaimAt","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"membershipDuration","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"membershipExpires","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"membershipFeePerToken","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"owner","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"revealedBaseURI","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"address","name":"","type":"address"},{"internalType":"address","name":"","type":"address"}],"name":"vaultBalance","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"address","name":"token","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"withdraw","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"stateMutability":"payable","type":"receive"},
] as const;

// ── ERC20 ABI (minimal – allowance + approve) ─────────────────────
const erc20Abi = [
  {
    "inputs":[{"internalType":"address","name":"owner","type":"address"},{"internalType":"address","name":"spender","type":"address"}],
    "name":"allowance",
    "outputs":[{"internalType":"uint256","name":"","type":"uint256"}],
    "stateMutability":"view",
    "type":"function"
  },
  {
    "inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],
    "name":"approve",
    "outputs":[{"internalType":"bool","name":"","type":"bool"}],
    "stateMutability":"nonpayable",
    "type":"function"
  },
] as const;

// ── Real ABI – MockOracle ─────────────────────────────────────────
const mockOracleAbi = [
  {"inputs":[{"internalType":"uint256","name":"_price","type":"uint256"}],"stateMutability":"nonpayable","type":"constructor"},
  {"inputs":[],"name":"getPrice","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"price","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[{"internalType":"uint256","name":"_price","type":"uint256"}],"name":"updatePrice","outputs":[],"stateMutability":"nonpayable","type":"function"},
] as const;

// ── Real ABI – Joker777SlotMachine ────────────────────────────────
const joker777SlotAbi = [
  {"inputs":[{"internalType":"address","name":"_owner","type":"address"}],"stateMutability":"nonpayable","type":"constructor"},
  {"inputs":[{"internalType":"address","name":"owner","type":"address"}],"name":"OwnableInvalidOwner","type":"error"},
  {"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"OwnableUnauthorizedAccount","type":"error"},
  {"inputs":[],"name":"ReentrancyGuardReentrantCall","type":"error"},
  {"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"previousOwner","type":"address"},{"indexed":true,"internalType":"address","name":"newOwner","type":"address"}],"name":"OwnershipTransferred","type":"event"},
  {"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"player","type":"address"},{"indexed":false,"internalType":"uint256","name":"betAmount","type":"uint256"},{"indexed":false,"internalType":"uint256","name":"rand","type":"uint256"},{"indexed":false,"internalType":"bool","name":"win","type":"bool"},{"indexed":false,"internalType":"bool","name":"jackpot","type":"bool"},{"indexed":false,"internalType":"uint256","name":"payout","type":"uint256"}],"name":"Spin","type":"event"},
  {"inputs":[{"internalType":"uint256","name":"","type":"uint256"}],"name":"allowedBets","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"allowedBetsLength","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"jackpotChance","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"jackpotFee","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"jackpotPool","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"nftContract","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"owner","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"paused","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"renounceOwnership","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[{"internalType":"address","name":"_nft","type":"address"}],"name":"setNFTContract","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[{"internalType":"bool","name":"v","type":"bool"}],"name":"setPaused","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[{"internalType":"uint256","name":"betIndex","type":"uint256"}],"name":"spin","outputs":[],"stateMutability":"payable","type":"function"},
  {"inputs":[{"internalType":"address","name":"newOwner","type":"address"}],"name":"transferOwnership","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"inputs":[],"name":"winChance","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"winMultiplier","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
  {"inputs":[],"name":"withdraw","outputs":[],"stateMutability":"nonpayable","type":"function"},
  {"stateMutability":"payable","type":"receive"},
] as const;

const client = createThirdwebClient({ clientId: import.meta.env.VITE_CLIENT_ID });
const MONAD = defineChain({
  id: 143,
  name: "Monad",
  nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
  rpc: import.meta.env.VITE_RPC_URL,
});

// ── SLOT SYMBOLS ───────────────────────────────────────────────────
interface SlotSymbol {
  id: string;
  label: string;
  color: string;
  bg: string;
  glow: string;
}

const SLOT_SYMBOLS: SlotSymbol[] = [
  { id: "USDC",   label: "USDC",   color: "#00eaff", bg: "rgba(0,234,255,0.10)",   glow: "#00eaff" },
  { id: "WMON",   label: "WMON",   color: "#ffffff", bg: "rgba(255,255,255,0.08)", glow: "#ffffff" },
  { id: "AUSD",   label: "AUSD",   color: "#e0f7fa", bg: "rgba(224,247,250,0.10)", glow: "#e0f7fa" },
  { id: "WBTC",   label: "WBTC",   color: "#00eaff", bg: "rgba(0,234,255,0.08)",   glow: "#00eaff" },
  { id: "cbBTC",  label: "cbBTC",  color: "#ffffff", bg: "rgba(255,255,255,0.06)", glow: "#ffffff" },
  { id: "WETH",   label: "WETH",   color: "#e0e0e0", bg: "rgba(224,224,224,0.08)", glow: "#e0e0e0" },
  { id: "USDT0",  label: "USDT0",  color: "#00eaff", bg: "rgba(0,234,255,0.10)",   glow: "#00eaff" },
  { id: "wstETH", label: "wstETH", color: "#e0f7fa", bg: "rgba(224,247,250,0.08)", glow: "#e0f7fa" },
  { id: "APR",    label: "APR",    color: "#ffffff", bg: "rgba(255,255,255,0.10)", glow: "#ffffff" },
  { id: "aprMON", label: "aprMON", color: "#00eaff", bg: "rgba(0,234,255,0.08)",   glow: "#00eaff" },
  { id: "DUST",   label: "DUST",   color: "#e0e0e0", bg: "rgba(224,224,224,0.06)", glow: "#e0e0e0" },
  { id: "LV",     label: "LV",     color: "#e0f7fa", bg: "rgba(224,247,250,0.10)", glow: "#e0f7fa" },
  { id: "BOB",    label: "BOB",    color: "#ffffff", bg: "rgba(255,255,255,0.08)", glow: "#ffffff" },
];

const randSymbol = () => SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];

// ── Quick buy amounts ──────────────────────────────────────────────
const QUICK_BUY_AMOUNTS = [5, 10, 20, 50, 100, 200, 500, 1000];

// ── Live Banner Component ─────────────────────────────────────────
function LiveBanner({ text, isMemberActive }: { text: string; isMemberActive: boolean }) {
  return (
    <div className="live-banner">
      <span className="live-banner-dot" />
      <span className="live-banner-icon">⛽</span>
      <span className="live-banner-text">{text}</span>
      <span className="live-banner-badge">LIVE</span>
    </div>
  );
}

// ── Token Reel Component ───────────────────────────────────────────
function TokenReel({ symbol, spinning }: { symbol: SlotSymbol; spinning: boolean }) {
  return (
    <div
      className={`reel${spinning ? " spinning" : ""}`}
      style={{
        background: symbol.bg,
        borderColor: symbol.color + "66",
        boxShadow: spinning ? "none" : `0 0 14px ${symbol.glow}55, inset 0 0 8px ${symbol.glow}22`,
      }}
    >
      <span
        className="reel-label"
        style={{ color: symbol.color, textShadow: `0 0 10px ${symbol.glow}` }}
      >
        {symbol.label}
      </span>
    </div>
  );
}

function ActionButton({ icon, children, onClick, color = "green", disabled = false, loading = false, title = "" }: {
  icon: string; children: React.ReactNode; onClick: () => void;
  color?: string; disabled?: boolean; loading?: boolean; title?: string;
}) {
  return (
    <button className={`btn btn-${color} full action-btn`} onClick={onClick} disabled={disabled || loading} title={title}>
      <span className="btn-icon">{loading ? <span className="spin-sm" /> : icon}</span>
      {children}
    </button>
  );
}

// ── BuyWidget Modal with quick amounts ───────────────────────────
function BuyModalContent({ title, onClose }: { title: string; onClose: () => void }) {
  const [buyAmount, setBuyAmount] = useState<number>(10);
  return (
    <div className="modal-box" onClick={e => e.stopPropagation()}>
      <div className="modal-hdr">
        <span>{title}</span>
        <button className="modal-close" onClick={onClose}>✕</button>
      </div>
      <div className="modal-body">
        <div className="buy-amount-section">
          <div className="buy-amount-label">Select Amount (USD)</div>
          <div className="quick-buy-grid">
            {QUICK_BUY_AMOUNTS.map(amt => (
              <button
                key={amt}
                className={`quick-buy-btn${buyAmount === amt ? " active" : ""}`}
                onClick={() => setBuyAmount(amt)}
              >
                ${amt}
              </button>
            ))}
          </div>
          <div className="custom-amount-row">
            <span className="custom-amount-label">Custom:</span>
            <div className="custom-amount-input-wrap">
              <span className="dollar-prefix">$</span>
              <input
                className="custom-amount-input"
                type="number"
                min={1}
                step={1}
                value={buyAmount}
                onChange={e => setBuyAmount(Number(e.target.value))}
                placeholder="0.00"
              />
            </div>
          </div>
        </div>
        <BuyWidget
          client={client}
          chain={MONAD}
          tokenAddress={NATIVE_TOKEN_ADDRESS}
          theme="dark"
        />
      </div>
    </div>
  );
}

// ── Bridge Modal ──────────────────────────────────────────────────
function BridgeModalContent({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-box" onClick={e => e.stopPropagation()}>
      <div className="modal-hdr">
        <span>🌉 Bridge to Monad</span>
        <button className="modal-close" onClick={onClose}>✕</button>
      </div>
      <div className="modal-body">
        <div className="bridge-info">
          <div className="bridge-info-title">Bridge tokens to Monad Network</div>
          <div className="bridge-info-sub">Chain ID: 143 · Native token: MON</div>
        </div>
        <div className="bridge-links">
          {[
            { name: "Stargate Bridge",  url: "https://stargate.finance/bridge", icon: "⭐" },
            { name: "LayerZero Bridge", url: "https://layerzero.network",       icon: "🔗" },
            { name: "Across Protocol",  url: "https://across.to",               icon: "🌐" },
            { name: "Relay Bridge",     url: "https://relay.link/bridge",       icon: "⚡" },
          ].map(b => (
            <a key={b.name} href={b.url} target="_blank" rel="noopener noreferrer" className="bridge-link-card">
              <span className="bridge-link-icon">{b.icon}</span>
              <div>
                <div className="bridge-link-name">{b.name}</div>
                <div className="bridge-link-url">{b.url.replace("https://", "")}</div>
              </div>
              <span className="bridge-link-arrow">→</span>
            </a>
          ))}
        </div>
        <div className="bridge-note">
          💡 Connect your wallet on the source chain and bridge MON or ERC-20 tokens to Monad (chain ID 143).
        </div>
      </div>
    </div>
  );
}

// ── NEAR Pay Modal ────────────────────────────────────────────────
function NearModalContent({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-box" onClick={e => e.stopPropagation()}>
      <div className="modal-hdr">
        <span>💚 NEAR Pay</span>
        <button className="modal-close" onClick={onClose}>✕</button>
      </div>
      <div className="modal-body">
        <div className="bridge-info">
          <div className="bridge-info-title">Pay with NEAR Protocol</div>
          <div className="bridge-info-sub">Cross-chain payments from NEAR to Monad</div>
        </div>
        <div className="bridge-links">
          {[
            { name: "NEAR <> EVM via Ref Finance", url: "https://app.ref.finance",   icon: "💚" },
            { name: "Rainbow Bridge",              url: "https://rainbowbridge.app", icon: "🌈" },
            { name: "NEAR Wallet",                 url: "https://wallet.near.org",   icon: "👛" },
            { name: "Banxa NEAR Onramp",           url: "https://banxa.com",         icon: "💳" },
          ].map(b => (
            <a key={b.name} href={b.url} target="_blank" rel="noopener noreferrer" className="bridge-link-card near-card">
              <span className="bridge-link-icon">{b.icon}</span>
              <div>
                <div className="bridge-link-name">{b.name}</div>
                <div className="bridge-link-url">{b.url.replace("https://", "")}</div>
              </div>
              <span className="bridge-link-arrow">→</span>
            </a>
          ))}
        </div>
        <div className="bridge-note near-note">
          💡 Use Rainbow Bridge to move assets from NEAR to EVM chains, then bridge to Monad.
        </div>
      </div>
    </div>
  );
}

// ── Joker777 Slot Machine Card ────────────────────────────────────
function Joker777Card({ client, chain }: { client: ReturnType<typeof createThirdwebClient>; chain: ReturnType<typeof defineChain> }) {
  const account = useActiveAccount();
  const { mutate: sendTx } = useSendTransaction();

  const [allowedBets, setAllowedBets]       = useState<bigint[]>([]);
  const [jackpotPool, setJackpotPool]       = useState("...");
  const [winChance, setWinChance]           = useState("...");
  const [jackpotChance, setJackpotChance]   = useState("...");
  const [winMultiplier, setWinMultiplier]   = useState("...");
  const [isPaused, setIsPaused]             = useState(false);
  const [selectedBetIdx, setSelectedBetIdx] = useState(0);
  const [isSpinning, setIsSpinning]         = useState(false);
  const [slotReels, setSlotReels]           = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>([
    SLOT_SYMBOLS[0], SLOT_SYMBOLS[1], SLOT_SYMBOLS[2],
  ]);
  const [slotAnimating, setSlotAnimating]   = useState(false);
  const [lastResult, setLastResult]         = useState("");

  const slotContract = getContract({ client, chain, address: JOKER777_SLOT, abi: joker777SlotAbi });

  async function loadSlotData() {
    try {
      const len = await readContract({ contract: slotContract, method: "allowedBetsLength", params: [] });
      const bets: bigint[] = [];
      for (let i = 0; i < Number(len); i++) {
        const bet = await readContract({ contract: slotContract, method: "allowedBets", params: [BigInt(i)] });
        bets.push(BigInt(bet));
      }
      setAllowedBets(bets);
    } catch { setAllowedBets([]); }

    try {
      const pool = await readContract({ contract: slotContract, method: "jackpotPool", params: [] });
      setJackpotPool((Number(pool) / 1e18).toFixed(4));
    } catch { setJackpotPool("N/A"); }

    try {
      const wc  = await readContract({ contract: slotContract, method: "winChance",     params: [] });
      const jc  = await readContract({ contract: slotContract, method: "jackpotChance", params: [] });
      const wm  = await readContract({ contract: slotContract, method: "winMultiplier", params: [] });
      const pau = await readContract({ contract: slotContract, method: "paused",        params: [] });
      setWinChance(wc.toString());
      setJackpotChance(jc.toString());
      setWinMultiplier(wm.toString());
      setIsPaused(Boolean(pau));
    } catch { /* ignore */ }
  }

  useEffect(() => { loadSlotData(); }, []);

  function animateReels(onDone: () => void) {
    setSlotAnimating(true);
    let count = 0;
    const iv = setInterval(() => {
      setSlotReels([randSymbol(), randSymbol(), randSymbol()]);
      if (++count > 22) {
        clearInterval(iv);
        const f: [SlotSymbol, SlotSymbol, SlotSymbol] = [randSymbol(), randSymbol(), randSymbol()];
        setSlotReels(f);
        setSlotAnimating(false);
        onDone();
      }
    }, 75);
  }

  async function handleSpin() {
    if (!account) return toast.error("Connect wallet first");
    if (isPaused)  return toast.error("Slot machine is paused");
    if (allowedBets.length === 0) return toast.error("No bet amounts loaded yet");

    const betAmount = allowedBets[selectedBetIdx];
    setIsSpinning(true);
    setLastResult("");
    animateReels(() => {});

    const tid = toast.loading(`Spinning with ${(Number(betAmount) / 1e18).toFixed(4)} MON…`);
    try {
      const tx = prepareContractCall({
        contract: slotContract,
        method: "spin",
        params: [BigInt(selectedBetIdx)],
        value: betAmount,
      });

      sendTx(tx as any, {
        onSuccess: (receipt) => {
          toast.success("🎰 Spin confirmed!", { id: tid });
          setIsSpinning(false);
          try {
            const spinLog = (receipt as any).logs?.find((l: any) =>
              l.topics?.[0]?.toLowerCase().includes("spin") || l.topics?.length === 2
            );
            if (spinLog) {
              const data: string = spinLog.data ?? "";
              if (data.length >= 2 + 5 * 64) {
                const winHex     = data.slice(2 + 2 * 64, 2 + 3 * 64);
                const jackpotHex = data.slice(2 + 3 * 64, 2 + 4 * 64);
                const payoutHex  = data.slice(2 + 4 * 64, 2 + 5 * 64);
                const isWin      = BigInt("0x" + winHex) === 1n;
                const isJackpot  = BigInt("0x" + jackpotHex) === 1n;
                const payout     = Number(BigInt("0x" + payoutHex)) / 1e18;
                if (isJackpot) {
                  setLastResult(`🎉 JACKPOT! You won ${payout.toFixed(4)} MON!`);
                  toast.success(`🎉 JACKPOT! ${payout.toFixed(4)} MON!`);
                } else if (isWin) {
                  setLastResult(`✅ You won ${payout.toFixed(4)} MON! 🎊`);
                } else {
                  setLastResult("😅 No win this time – spin again!");
                }
              }
            }
          } catch { /* log decode failed */ }
          loadSlotData();
        },
        onError: (e) => {
          toast.error("❌ " + e.message.slice(0, 80), { id: tid });
          setIsSpinning(false);
          setSlotAnimating(false);
          setLastResult("❌ Transaction failed");
        },
      });
    } catch (e: any) {
      toast.error("❌ " + e.message.slice(0, 80), { id: tid });
      setIsSpinning(false);
      setSlotAnimating(false);
    }
  }

  const currentBetMON = allowedBets.length > 0
    ? (Number(allowedBets[selectedBetIdx]) / 1e18).toFixed(4)
    : "—";

  const jokerStats = [
    { icon: "🏆", label: "Jackpot Pool",   value: `${jackpotPool} MON` },
    { icon: "🎯", label: "Win Chance",     value: `1 in ${winChance}` },
    { icon: "💥", label: "Jackpot Chance", value: `1 in ${jackpotChance}` },
    { icon: "✖",  label: "Multiplier",     value: `${winMultiplier}×` },
  ];

  return (
    <div className="card">
      <div className="card-hdr joker-hdr">🃏 JOKER777 SLOT MACHINE</div>
      <div className="card-body">
        <div className="joker-stats-row">
          {jokerStats.map((s, i) => (
            <div key={i} className="joker-stat glass-box">
              <div className="joker-stat-icon">{s.icon}</div>
              <div className="joker-stat-lbl">{s.label}</div>
              <div className="joker-stat-val">{s.value}</div>
            </div>
          ))}
        </div>

        {isPaused && (
          <div className="joker-paused-banner">⏸ Slot machine is currently paused by owner</div>
        )}

        <div className="slot-machine glass-box">
          <div className="slot-label">🎰 JOKER777 — SPIN TO WIN MON</div>
          <div className="slot-hint">Real on-chain randomness · Win up to {winMultiplier}× your bet</div>
          <div className={`slot-reels${slotAnimating ? " spinning" : ""}`}>
            <TokenReel symbol={slotReels[0]} spinning={slotAnimating} />
            <div className="reel-sep">|</div>
            <TokenReel symbol={slotReels[1]} spinning={slotAnimating} />
            <div className="reel-sep">|</div>
            <TokenReel symbol={slotReels[2]} spinning={slotAnimating} />
          </div>
          {lastResult && <div className="slot-result">{lastResult}</div>}
        </div>

        {allowedBets.length > 0 ? (
          <div className="field-group">
            <label className="field-lbl">Select Bet Amount (MON)</label>
            <div className="joker-bet-grid">
              {allowedBets.map((bet, idx) => (
                <button
                  key={idx}
                  className={`joker-bet-btn${selectedBetIdx === idx ? " active" : ""}`}
                  onClick={() => setSelectedBetIdx(idx)}
                  disabled={isSpinning}
                >
                  {(Number(bet) / 1e18).toFixed(4)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="token-warning">⚠️ Loading bet amounts from contract…</div>
        )}

        <ActionButton
          icon="🎰"
          color="neon"
          onClick={handleSpin}
          loading={isSpinning}
          disabled={isPaused || allowedBets.length === 0 || !account}
          title={!account ? "Connect wallet to spin" : isPaused ? "Paused" : `Bet ${currentBetMON} MON`}
        >
          {isSpinning ? "Spinning…" : `SPIN! (${currentBetMON} MON)`}
        </ActionButton>

        <ActionButton icon="🔄" color="ghost" onClick={loadSlotData}>
          Refresh Slot Data
        </ActionButton>

        <div className="oracle-box glass-box">
          <span className="oracle-lbl">📄 Contract</span>
          <span className="oracle-addr">{JOKER777_SLOT.slice(0, 6)}…{JOKER777_SLOT.slice(-4)}</span>
        </div>
      </div>
    </div>
  );
}

// ── MAIN COMPONENT ────────────────────────────────────────────────
export default function MoonBarStation() {
  const account = useActiveAccount();
  const { mutate: sendTx } = useSendTransaction();

  const [monPrice, setMonPrice]             = useState("...");
  const [vaultBal, setVaultBal]             = useState("...");
  const [membership, setMembership]         = useState("...");
  const [isMemberActive, setIsMemberActive] = useState(false);
  const [badgeId, setBadgeId]               = useState("...");
  const [tokenList, setTokenList]           = useState<string[]>([]);
  const [selectedToken, setSelectedToken]   = useState("");
  const [memberFee, setMemberFee]           = useState("...");
  const [depositAmt, setDepositAmt]         = useState("");
  const [withdrawAmt, setWithdrawAmt]       = useState("");
  const [revealUri, setRevealUri]           = useState("");
  const [audioPlaying, setAudioPlaying]     = useState(false);
  const [loading, setLoading]               = useState(false);

  const [isApproving, setIsApproving]       = useState(false);
  const [isDepositing, setIsDepositing]     = useState(false);
  const [isWithdrawing, setIsWithdrawing]   = useState(false);
  const [isDonating, setIsDonating]         = useState(false);
  const [isBuyingMembership, setIsBuyingMembership] = useState(false);
  const [isClaimingGas, setIsClaimingGas]   = useState(false);
  const [isRevealing, setIsRevealing]       = useState(false);

  const [depositAllowance, setDepositAllowance] = useState<bigint>(0n);
  const [memberAllowance, setMemberAllowance]   = useState<bigint>(0n);

  const [slotReels, setSlotReels]     = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>([
    SLOT_SYMBOLS[0], SLOT_SYMBOLS[1], SLOT_SYMBOLS[2],
  ]);
  const [slotSpinning, setSlotSpinning] = useState(false);
  const [slotResult, setSlotResult]     = useState("");

  const [showSwap, setShowSwap]     = useState(false);
  const [showBridge, setShowBridge] = useState(false);
  const [showNear, setShowNear]     = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);

  const gasContract    = getContract({ client, chain: MONAD, address: GAS_SYSTEM,    abi: gasSystemAbi });
  const badgeContract  = getContract({ client, chain: MONAD, address: GAS_BADGE_NFT, abi: gasBadgeNftAbi });
  const oracleContract = getContract({ client, chain: MONAD, address: MOCK_ORACLE,   abi: mockOracleAbi });

  function getErc20Contract(tokenAddr: string) {
    return getContract({ client, chain: MONAD, address: tokenAddr as `0x${string}`, abi: erc20Abi });
  }

  async function refreshAllowances(tokenAddr?: string) {
    const tok = tokenAddr ?? selectedToken;
    if (!account || !tok) return;
    try {
      const erc20 = getErc20Contract(tok);
      const [depAllow, memAllow] = await Promise.all([
        readContract({ contract: erc20, method: "allowance", params: [account.address as `0x${string}`, GAS_SYSTEM as `0x${string}`] }),
        readContract({ contract: erc20, method: "allowance", params: [account.address as `0x${string}`, GAS_SYSTEM as `0x${string}`] }),
      ]);
      setDepositAllowance(BigInt(depAllow));
      setMemberAllowance(BigInt(memAllow));
    } catch {
      setDepositAllowance(0n);
      setMemberAllowance(0n);
    }
  }

  async function loadData() {
    setLoading(true);
    try {
      const p = await readContract({ contract: oracleContract, method: "getPrice", params: [] });
      setMonPrice((Number(p) / 1e18).toFixed(6));
    } catch { setMonPrice("N/A"); }

    let tl: string[] = [];
    try {
      const res = await readContract({ contract: gasContract, method: "getTokenList", params: [] });
      tl = [...res];
      setTokenList(tl);
      if (tl.length > 0) setSelectedToken(prev => prev || tl[0]);
    } catch { setTokenList([]); }

    if (account) {
      try {
        const m = await readContract({ contract: gasContract, method: "isMember", params: [account.address as `0x${string}`] });
        setIsMemberActive(m);
      } catch { setIsMemberActive(false); }

      try {
        const e = await readContract({ contract: gasContract, method: "membershipExpires", params: [account.address as `0x${string}`] });
        const n = Number(e);
        setMembership(n === 0 ? "No membership" : new Date(n * 1000).toLocaleDateString());
      } catch { setMembership("N/A"); }

      const tok = tl[0] || selectedToken;
      if (tok) {
        try {
          const fee = await readContract({ contract: gasContract, method: "membershipFeePerToken", params: [tok as `0x${string}`] });
          setMemberFee((Number(fee) / 1e18).toFixed(4));
        } catch { setMemberFee("N/A"); }

        try {
          const b = await readContract({ contract: gasContract, method: "vaultBalance", params: [account.address as `0x${string}`, tok as `0x${string}`] });
          setVaultBal((Number(b) / 1e18).toFixed(4));
        } catch { setVaultBal("0"); }

        await refreshAllowances(tok);
      }

      try {
        const id = await readContract({ contract: badgeContract, method: "badgeOf", params: [account.address as `0x${string}`] });
        setBadgeId(id.toString());
      } catch { setBadgeId("None"); }
    }
    setLoading(false);
  }

  useEffect(() => { loadData(); }, [account]);
  useEffect(() => { refreshAllowances(); }, [selectedToken, account]);

  function doApprove(tokenAddr: string, amountBigInt: bigint): Promise<void> {
    return new Promise((resolve, reject) => {
      const erc20 = getErc20Contract(tokenAddr);
      const approveTx = prepareContractCall({
        contract: erc20,
        method: "approve",
        params: [GAS_SYSTEM as `0x${string}`, amountBigInt],
      });
      sendTx(approveTx as any, {
        onSuccess: () => resolve(),
        onError: (e) => reject(e),
      });
    });
  }

  async function handleDeposit() {
    if (!account || !depositAmt) return toast.error("Enter amount first");
    if (!selectedToken) return toast.error("No accepted token in contract");
    const amt = BigInt(Math.round(parseFloat(depositAmt) * 1e18));
    if (depositAllowance < amt) {
      setIsApproving(true);
      const tid = toast.loading(`⏳ Approving ${depositAmt} tokens…`);
      try {
        await doApprove(selectedToken, amt);
        toast.success("✅ Approved!", { id: tid });
        setDepositAllowance(amt);
        setIsApproving(false);
      } catch (e: any) {
        toast.error("❌ Approve failed: " + e.message.slice(0, 80), { id: tid });
        setIsApproving(false);
        return;
      }
    }
    setIsDepositing(true);
    const tid = toast.loading("Depositing...");
    try {
      const tx = prepareContractCall({ contract: gasContract, method: "deposit", params: [selectedToken as `0x${string}`, amt] });
      sendTx(tx, {
        onSuccess: () => { toast.success("✅ Deposit OK!", { id: tid }); setIsDepositing(false); setDepositAmt(""); loadData(); },
        onError: (e) => { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsDepositing(false); },
      });
    } catch (e: any) { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsDepositing(false); }
  }

  async function handleWithdraw() {
    if (!account || !withdrawAmt) return toast.error("Enter amount first");
    if (!selectedToken) return toast.error("No accepted token in contract");
    setIsWithdrawing(true);
    const tid = toast.loading("Withdrawing...");
    try {
      const amt = BigInt(Math.round(parseFloat(withdrawAmt) * 1e18));
      const tx = prepareContractCall({ contract: gasContract, method: "withdraw", params: [selectedToken as `0x${string}`, amt] });
      sendTx(tx, {
        onSuccess: () => { toast.success("✅ Withdraw OK!", { id: tid }); setIsWithdrawing(false); setWithdrawAmt(""); loadData(); },
        onError: (e) => { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsWithdrawing(false); },
      });
    } catch (e: any) { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsWithdrawing(false); }
  }

  async function handleDonate() {
    if (!account) return toast.error("Connect wallet first");
    setIsDonating(true);
    const tid = toast.loading("Donating 0.01 MON...");
    try {
      const tx = prepareTransaction({ to: GAS_SYSTEM as `0x${string}`, value: BigInt(1e16), chain: MONAD, client });
      sendTx(tx as any, {
        onSuccess: () => { toast.success("✅ Donated 0.01 MON! ❤️", { id: tid }); setIsDonating(false); },
        onError: (e) => { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsDonating(false); },
      });
    } catch (e: any) { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsDonating(false); }
  }

  // ── FIX: was "hand leBuyMembership" (syntax error) ──
  async function handleBuyMembership() {
    if (!account) return toast.error("Connect wallet first");
    if (!selectedToken) return toast.error("No accepted token.");
    let feeBigInt: bigint;
    try {
      const fee = await readContract({ contract: gasContract, method: "membershipFeePerToken", params: [selectedToken as `0x${string}`] });
      feeBigInt = BigInt(fee);
    } catch { feeBigInt = BigInt(Math.round(parseFloat(memberFee) * 1e18)); }

    if (memberAllowance < feeBigInt) {
      setIsApproving(true);
      const tid = toast.loading(`⏳ Approving membership fee…`);
      try {
        await doApprove(selectedToken, feeBigInt);
        toast.success("✅ Approved!", { id: tid });
        setMemberAllowance(feeBigInt);
        setIsApproving(false);
      } catch (e: any) { toast.error("❌ Approve failed: " + e.message.slice(0, 80), { id: tid }); setIsApproving(false); return; }
    }
    setIsBuyingMembership(true);
    const tid = toast.loading("Buying membership...");
    try {
      const tx = prepareContractCall({ contract: gasContract, method: "buyMembership", params: [selectedToken as `0x${string}`] });
      sendTx(tx, {
        onSuccess: () => { toast.success("✅ Membership purchased!", { id: tid }); setIsBuyingMembership(false); loadData(); },
        onError: (e) => { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsBuyingMembership(false); },
      });
    } catch (e: any) { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsBuyingMembership(false); }
  }

  async function handleClaimGas() {
    if (!account) return toast.error("Connect wallet first");
    if (!isMemberActive) return toast.error("Active membership required");
    setIsClaimingGas(true);
    const tid = toast.loading("Claiming gas...");
    try {
      const tx = prepareContractCall({ contract: gasContract, method: "claimGas", params: [] });
      sendTx(tx, {
        onSuccess: () => { toast.success("✅ Gas claimed!", { id: tid }); setIsClaimingGas(false); loadData(); },
        onError: (e) => { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsClaimingGas(false); },
      });
    } catch (e: any) { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsClaimingGas(false); }
  }

  async function handleReveal() {
    if (!account || !badgeId || badgeId === "None" || badgeId === "0") return toast.error("No badge to reveal");
    if (!revealUri) return toast.error("Enter reveal URI");
    setIsRevealing(true);
    const tid = toast.loading("Revealing badge...");
    try {
      const tx = prepareContractCall({ contract: badgeContract, method: "revealForMember", params: [BigInt(badgeId), revealUri] });
      sendTx(tx, {
        onSuccess: () => { toast.success("✅ Badge revealed! ✨", { id: tid }); setIsRevealing(false); },
        onError: (e) => { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsRevealing(false); },
      });
    } catch (e: any) { toast.error("❌ " + e.message.slice(0, 80), { id: tid }); setIsRevealing(false); }
  }

  function spinVisualSlot() {
    if (slotSpinning) return;
    setSlotSpinning(true);
    setSlotResult("");
    let count = 0;
    const iv = setInterval(() => {
      setSlotReels([randSymbol(), randSymbol(), randSymbol()]);
      if (++count > 22) {
        clearInterval(iv);
        const f: [SlotSymbol, SlotSymbol, SlotSymbol] = [randSymbol(), randSymbol(), randSymbol()];
        setSlotReels(f);
        setSlotSpinning(false);
        if (f[0].id === f[1].id && f[1].id === f[2].id) {
          setSlotResult(`🎉 JACKPOT! ${f[0].label} × 3!`);
          toast.success(`🎉 JACKPOT! ${f[0].label} × 3!`);
        } else if (f[0].id === f[1].id || f[1].id === f[2].id || f[0].id === f[2].id) {
          const match = f[0].id === f[1].id ? f[0].label : f[1].id === f[2].id ? f[1].label : f[0].label;
          setSlotResult(`✨ 2× ${match}! Almost!`);
        } else {
          setSlotResult("😅 No match – spin again!");
        }
      }
    }, 75);
  }

  function toggleAudio() {
    if (!audioRef.current) return;
    if (audioPlaying) { audioRef.current.pause(); setAudioPlaying(false); toast("⏸ Music paused"); }
    else { audioRef.current.play(); setAudioPlaying(true); toast.success("🎹 Piano playing!"); }
  }

  const shortAddr = (a: string) => a ? a.slice(0, 6) + "..." + a.slice(-4) : "";
  const hasBadge = badgeId !== "None" && badgeId !== "0" && badgeId !== "...";
  const depositAmtBig = depositAmt ? BigInt(Math.round(parseFloat(depositAmt) * 1e18)) : 0n;
  const needsDepositApprove = depositAmtBig > 0n && depositAllowance < depositAmtBig;

  const bannerText = `LIVE · Monad Network · MON Price: $${monPrice} · ${isMemberActive ? "Membership Active ✓" : "No Active Membership"} · Vault Balance: ${vaultBal}`;

  return (
    <>
      <style>{CSS}</style>
      <audio ref={audioRef} loop src="/piano.mp3" />
      <div className="root">
        {/* BACKGROUND */}
        <div className="bg" />
        <div className="overlay" />
        <div className="grid-lines" />
        <div className="scanlines" />

        {/* HEADER */}
        <header className="header glass-box">
          <div className="logo">
            <div className="logo-icon-wrap">⛽</div>
            <div>
              <div className="logo-title">CRIPTO GAS POMP</div>
              <div className="logo-sub">MONAD NETWORK · 2026</div>
            </div>
          </div>
          <div className="price-chip glass-box">
            <span className="price-dot" />
            <span className="price-lbl">MON/USD</span>
            <span className="price-val">${monPrice}</span>
          </div>
          <ConnectButton client={client} chain={MONAD} theme="dark" btnTitle="⚡ Connect" />
        </header>

        <div className="page">
          <div className="hero">
            <div className="hero-glow" />
            <h1 className="hero-title">⛽ CRIPTO GAS POMP TEAM ⛽</h1>
            <p className="hero-sub">Deposit · Membership · NFT Badge · Joker777 Slot · Piano Bar</p>
          </div>

          {/* LIVE BANNER */}
          <LiveBanner text={bannerText} isMemberActive={isMemberActive} />

          {/* STATS */}
          {account && (
            <div className="stats">
              {[
                { icon: "💰", lbl: "Vault Balance",  val: `${vaultBal}` },
                { icon: isMemberActive ? "✅" : "❌", lbl: "Membership", val: isMemberActive ? "Active" : "Inactive" },
                { icon: "🎟",  lbl: "NFT Badge",       val: hasBadge ? `#${badgeId}` : "None" },
                { icon: "📈",  lbl: "MON Price",       val: `$${monPrice}` },
              ].map((s, i) => (
                <div key={i} className="stat-card glass-box">
                  <div className="stat-icon">{s.icon}</div>
                  <div>
                    <div className="stat-lbl">{s.lbl}</div>
                    <div className="stat-val">{loading ? "..." : s.val}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TOKEN SELECTOR */}
          {tokenList.length > 0 ? (
            <div className="token-bar glass-box">
              <span className="oracle-lbl">💎 Token:</span>
              <select className="token-select" value={selectedToken} onChange={e => setSelectedToken(e.target.value)}>
                {tokenList.map(t => <option key={t} value={t}>{shortAddr(t)}</option>)}
              </select>
              <span className="token-fee">Fee: {memberFee} tokens</span>
              {account && (
                <span className="allowance-badge">
                  ✅ Allowance: {depositAllowance === 0n ? "0" : (Number(depositAllowance) / 1e18).toFixed(4)}
                </span>
              )}
            </div>
          ) : account && (
            <div className="token-warning">⚠️ No accepted tokens in contract. Admin must call <code>addToken()</code> first.</div>
          )}

          <div className="main-grid">

            {/* VAULT */}
            <div className="card glass-box">
              <div className="card-hdr">💰 VAULT & DONATE</div>
              <div className="card-body">
                <div className="field-group">
                  <label className="field-lbl">Deposit (ERC20)</label>
                  <div className="quick-amounts">
                    {[0.1, 1, 10].map(v => <button key={v} className="btn btn-ghost quick-btn" onClick={() => setDepositAmt(v.toString())}>{v}</button>)}
                  </div>
                  <div className="field-row">
                    <input className="field-inp" type="number" placeholder="0.00" value={depositAmt} onChange={e => setDepositAmt(e.target.value)} />
                  </div>
                  {depositAmt && parseFloat(depositAmt) > 0 && (
                    <div className="approve-flow glass-box">
                      <div className={`flow-step${!needsDepositApprove ? " done" : " active"}`}>
                        <span className="flow-num">{!needsDepositApprove ? "✓" : "1"}</span>
                        <span>{!needsDepositApprove ? "Approved ✓" : `Approve ${depositAmt}`}</span>
                      </div>
                      <div className="flow-arrow">→</div>
                      <div className={`flow-step${!needsDepositApprove ? " active" : ""}`}>
                        <span className="flow-num">2</span>
                        <span>Deposit</span>
                      </div>
                    </div>
                  )}
                  <ActionButton
                    icon={needsDepositApprove ? "🔓" : "➕"}
                    color="neon"
                    onClick={handleDeposit}
                    loading={isApproving || isDepositing}
                    disabled={!depositAmt || parseFloat(depositAmt) <= 0}
                  >
                    {isApproving ? "Approving…" : isDepositing ? "Depositing…" : needsDepositApprove ? "Approve & Deposit" : "Deposit"}
                  </ActionButton>
                </div>

                <div className="field-group">
                  <label className="field-lbl">Withdraw</label>
                  <div className="quick-amounts">
                    {[0.1, 1, 10].map(v => <button key={v} className="btn btn-ghost quick-btn" onClick={() => setWithdrawAmt(v.toString())}>{v}</button>)}
                  </div>
                  <div className="field-row">
                    <input className="field-inp" type="number" placeholder="0.00" value={withdrawAmt} onChange={e => setWithdrawAmt(e.target.value)} />
                    <ActionButton icon="⬅" color="outline" onClick={handleWithdraw} loading={isWithdrawing}>
                      {isWithdrawing ? "..." : "Withdraw"}
                    </ActionButton>
                  </div>
                </div>

                <div className="donate-section glass-box">
                  <div className="donate-label">❤️ Donate native MON (no approve needed)</div>
                  <ActionButton icon="❤️" color="red" onClick={handleDonate} loading={isDonating}>
                    {isDonating ? "Donating..." : "Donate 0.01 MON"}
                  </ActionButton>
                </div>

                <div className="vault-balance-row glass-box">
                  <span className="oracle-lbl">💰 Vault Balance</span>
                  <span className="oracle-val">{vaultBal}</span>
                </div>
              </div>
            </div>

            {/* MEMBERSHIP */}
            <div className="card glass-box">
              <div className="card-hdr">⛽ GAS PUMP & MEMBERSHIP</div>
              <div className="card-body">
                <div className="member-status glass-box">
                  {[
                    { lbl: "Status",    val: isMemberActive ? "✅ Active" : "❌ Inactive", active: isMemberActive },
                    { lbl: "Expires",   val: membership },
                    { lbl: "Fee",       val: `${memberFee} tokens` },
                    { lbl: "Allowance", val: memberAllowance === 0n ? "0 (need approve)" : (Number(memberAllowance) / 1e18).toFixed(4) },
                  ].map((r, i) => (
                    <div key={i} className="member-row">
                      <span className="member-lbl">{r.lbl}</span>
                      <span className={i === 0 ? (isMemberActive ? "badge-active" : "badge-inactive") : "member-val"}>{r.val}</span>
                    </div>
                  ))}
                </div>

                {/* FIX: was "hand leBuyMembership" — now correctly "handleBuyMembership" */}
                <ActionButton icon={memberAllowance === 0n ? "🔓" : "🎟"} color="neon" onClick={handleBuyMembership} loading={isApproving || isBuyingMembership} disabled={!selectedToken}>
                  {isApproving ? "Approving…" : isBuyingMembership ? "Purchasing…" : memberAllowance === 0n ? "Approve & Buy Membership" : "Buy Membership"}
                </ActionButton>
                <ActionButton icon="⛽" color="outline" onClick={handleClaimGas} loading={isClaimingGas} disabled={!isMemberActive}>
                  {isClaimingGas ? "Claiming..." : "Claim Gas Reward"}
                </ActionButton>
                <ActionButton icon="🔄" color="ghost" onClick={loadData} loading={loading}>
                  {loading ? "Refreshing..." : "Refresh Data"}
                </ActionButton>
              </div>
            </div>

            {/* NFT BADGE */}
            <div className="card glass-box">
              <div className="card-hdr">🎟 NFT BADGE & ORACLE</div>
              <div className="card-body">
                <div className="nft-display glass-box">
                  {!hasBadge ? (
                    <div className="nft-empty">
                      <div className="nft-lock">🔒</div>
                      <div className="nft-empty-txt">No Badge Yet</div>
                      <div className="nft-empty-hint">Buy membership → badge minted automatically</div>
                    </div>
                  ) : (
                    <div className="nft-found">
                      <div className="nft-emoji">🎟</div>
                      <div className="nft-id">Badge #{badgeId}</div>
                      <div className="nft-net">Monad Mainnet</div>
                    </div>
                  )}
                </div>
                {hasBadge && (
                  <div className="field-group">
                    <label className="field-lbl">Reveal URI (ipfs://... or https://...)</label>
                    <input className="field-inp" placeholder="ipfs://Qm..." value={revealUri} onChange={e => setRevealUri(e.target.value)} />
                  </div>
                )}
                <ActionButton icon="✨" color="neon" onClick={handleReveal} loading={isRevealing} disabled={!hasBadge || !revealUri}>
                  {isRevealing ? "Revealing..." : "Reveal NFT Badge"}
                </ActionButton>
                <div className="oracle-box glass-box">
                  <span className="oracle-lbl">📈 Oracle Price</span>
                  <span className="oracle-val">${monPrice} USD</span>
                </div>
                <div className="oracle-box glass-box">
                  <span className="oracle-lbl">📄 Oracle</span>
                  <span className="oracle-addr">{shortAddr(MOCK_ORACLE)}</span>
                </div>
              </div>
            </div>

            {/* VISUAL SLOT + PIANO */}
            <div className="card glass-box">
              <div className="card-hdr">🎰 LUCKY SLOT (FUN) & 🎹 PIANO BAR</div>
              <div className="card-body">
                <div className="slot-machine glass-box">
                  <div className="slot-label">🎰 LUCKY SLOT — TOKEN SYMBOLS</div>
                  <div className="slot-hint">Visual fun only · Use Joker777 below for real MON wins!</div>
                  <div className={`slot-reels${slotSpinning ? " spinning" : ""}`}>
                    <TokenReel symbol={slotReels[0]} spinning={slotSpinning} />
                    <div className="reel-sep">|</div>
                    <TokenReel symbol={slotReels[1]} spinning={slotSpinning} />
                    <div className="reel-sep">|</div>
                    <TokenReel symbol={slotReels[2]} spinning={slotSpinning} />
                  </div>
                  {slotResult && <div className="slot-result">{slotResult}</div>}
                  <button className="btn btn-neon full action-btn" onClick={spinVisualSlot} disabled={slotSpinning}>
                    <span className="btn-icon">{slotSpinning ? "🎰" : "🎯"}</span>
                    {slotSpinning ? "Spinning..." : "SPIN (Fun)"}
                  </button>
                  <div className="token-strip">
                    {SLOT_SYMBOLS.map(s => (
                      <span key={s.id} className="token-chip" style={{ color: s.color, borderColor: s.color + "55", background: s.bg }}>
                        {s.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="piano-player glass-box">
                  <div className="piano-label">🎹 PIANO BAR</div>
                  <div className="piano-row">
                    <button className="btn btn-neon piano-btn" onClick={toggleAudio}>
                      {audioPlaying ? "⏸ Pause" : "▶️ Play Piano"}
                    </button>
                    <div className={`piano-vis${audioPlaying ? " active" : ""}`}>
                      {[...Array(10)].map((_, i) => <div key={i} className="pbar" style={{ animationDelay: `${i * 0.07}s` }} />)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* JOKER777 SLOT — full width */}
            <div style={{ gridColumn: "1 / -1" }}>
              <Joker777Card client={client} chain={MONAD} />
            </div>
          </div>
        </div>

        {/* BOTTOM BAR */}
        <div className="bottom-bar glass-box">
          <div className="bb-glow" />
          <div className="bb-inner">
            <div className="bb-title">🍺 WELCOME TO CRIPTO GAS POMP BAR · MONAD 2026 🍺</div>
            <div className="bb-actions">
              <ConnectButton client={client} chain={MONAD} theme="dark" btnTitle="⚡ Connect Wallet" />
              <button className="btn btn-neon action-btn" onClick={() => setShowSwap(true)}><span className="btn-icon">🔄</span>Swap</button>
              <button className="btn btn-outline action-btn" onClick={() => setShowBridge(true)}><span className="btn-icon">🌉</span>Bridge</button>
              <button className="btn btn-outline action-btn" onClick={() => setShowNear(true)}><span className="btn-icon">💚</span>NEAR Pay</button>
              <button className="btn btn-red action-btn" onClick={toggleAudio}><span className="btn-icon">{audioPlaying ? "⏸" : "🎹"}</span>{audioPlaying ? "Stop" : "Music"}</button>
            </div>
          </div>
        </div>

        {/* MODALS */}
        {showSwap && (
          <div className="modal-overlay" onClick={() => setShowSwap(false)}>
            <BuyModalContent title="🔄 Swap / Buy MON" onClose={() => setShowSwap(false)} />
          </div>
        )}
        {showBridge && (
          <div className="modal-overlay" onClick={() => setShowBridge(false)}>
            <BridgeModalContent onClose={() => setShowBridge(false)} />
          </div>
        )}
        {showNear && (
          <div className="modal-overlay" onClick={() => setShowNear(false)}>
            <NearModalContent onClose={() => setShowNear(false)} />
          </div>
        )}
      </div>
    </>
  );
}

// ══════════════════════════════════════════════════════════════════
//  CSS — BLACK + WHITE/CYAN GLASS THEME (updated)
// ══════════════════════════════════════════════════════════════════
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Rajdhani:wght@400;600;700&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}

:root {
  /* ── UPDATED: white/cyan accent palette ── */
  --neon:        #ffffff;
  --neon-dim:    #00eaff;
  --neon-pale:   #e0f7fa;
  --neon-ghost:  #f5f5f5;
  --black:       #000000;
  --black-card:  #0A0A0A;
  --black-deep:  #050505;
  --glass-bg:    rgba(0,0,0,0.45);
  --glass-border: rgba(255,255,255,0.35);
  --glass-glow:  rgba(0,234,255,0.15);
  --glass-inset: rgba(255,255,255,0.06);
  --text:        #ffffff;
  --text-dim:    rgba(255,255,255,0.65);
  --text-ghost:  rgba(255,255,255,0.35);
  --red-neon:    #FF3131;
  --accent:      #00eaff;
}

body {
  background: var(--black);
  color: var(--text);
  font-family: 'Rajdhani', 'Share Tech Mono', monospace;
  min-height: 100vh;
  overflow-x: hidden;
  letter-spacing: 0.02em;
}

.root { min-height: 100vh; position: relative; padding-bottom: 160px; background: var(--black); }

/* ── BACKGROUND — darker overlay for legibility ── */
.bg {
  position: fixed; inset: 0; z-index: -3;
  background-image:
    linear-gradient(rgba(0,0,0,0.72), rgba(0,0,0,0.72)),
    url("/background.jpg");
  background-size: cover; background-position: center; background-repeat: no-repeat;
  filter: brightness(0.55) saturate(0.4);
  transform: scale(1.05);
  animation: bgFloat 25s infinite alternate ease-in-out;
}
@keyframes bgFloat { 0%{transform:scale(1.05) translateY(0)} 100%{transform:scale(1.1) translateY(-12px)} }

/* ── OVERLAY — more opaque for better contrast ── */
.overlay {
  position: fixed; inset: 0; z-index: -2;
  background: radial-gradient(ellipse at 50% 0%, rgba(0,20,40,0.25), rgba(0,0,0,0.85) 70%);
  pointer-events: none;
}

.grid-lines {
  position: fixed; inset: 0; z-index: -1;
  background-image:
    linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
  background-size: 48px 48px;
  pointer-events: none;
}

.scanlines {
  position: fixed; inset: 0; z-index: 1;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 2px,
    rgba(0,0,0,0.06) 2px,
    rgba(0,0,0,0.06) 4px
  );
  pointer-events: none;
}

/* ── GLASS BOX ── */
.glass-box {
  background: rgba(0,0,0,0.45);
  border: 1.5px solid rgba(255,255,255,0.22);
  border-radius: 14px;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow:
    0 0 12px rgba(0,234,255,0.10),
    0 0 28px rgba(0,234,255,0.05),
    inset 0 0 16px rgba(255,255,255,0.03);
  transition: box-shadow 0.25s, border-color 0.25s;
}
.glass-box:hover {
  border-color: rgba(0,234,255,0.55);
  box-shadow:
    0 0 20px rgba(0,234,255,0.22),
    0 0 48px rgba(0,234,255,0.08),
    inset 0 0 20px rgba(0,234,255,0.06);
}

/* ── HEADER ── */
.header {
  position: sticky; top: 0; z-index: 200;
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 32px;
  border-radius: 0 !important;
  border-top: none; border-left: none; border-right: none;
  border-bottom: 1.5px solid rgba(255,255,255,0.15);
  background: rgba(0,0,0,0.94) !important;
  backdrop-filter: blur(24px);
  box-shadow: 0 2px 40px rgba(0,234,255,0.08), 0 0 80px rgba(0,234,255,0.03);
  gap: 16px; flex-wrap: wrap;
}
.logo { display: flex; align-items: center; gap: 14px; }
.logo-icon-wrap {
  width: 44px; height: 44px;
  background: rgba(0,234,255,0.10);
  border: 1.5px solid rgba(0,234,255,0.45);
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center; font-size: 1.5rem;
  box-shadow: 0 0 18px rgba(0,234,255,0.25); flex-shrink: 0;
}
.logo-title {
  font-size: 1.1rem; font-weight: 700; letter-spacing: 0.15em;
  color: #fff;
  text-shadow: 0 0 10px rgba(0,234,255,0.6), 0 0 24px rgba(0,234,255,0.3);
  font-family: 'Share Tech Mono', monospace;
  animation: titlePulse 3s infinite alternate;
}
@keyframes titlePulse {
  0%  { text-shadow: 0 0 8px rgba(0,234,255,0.4), 0 0 20px rgba(0,234,255,0.2); }
  100%{ text-shadow: 0 0 16px rgba(0,234,255,0.8), 0 0 40px rgba(0,234,255,0.4), 0 0 60px rgba(0,234,255,0.15); }
}
.logo-sub { font-size: 0.6rem; color: var(--text-dim); letter-spacing: 0.25em; text-transform: uppercase; margin-top: 2px; }

.price-chip {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 16px; flex-shrink: 0;
}
.price-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 8px var(--accent); animation: pd 2s infinite; flex-shrink: 0; }
@keyframes pd { 0%,100%{opacity:1} 50%{opacity:0.2} }
.price-lbl { font-size: 0.6rem; color: var(--text-dim); letter-spacing: 0.12em; text-transform: uppercase; }
.price-val { font-size: 0.95rem; font-weight: 700; color: #fff; text-shadow: 0 0 8px rgba(0,234,255,0.5); }

/* ── PAGE ── */
.page { max-width: 1160px; margin: 0 auto; padding: 32px 20px 48px; }

.hero { position: relative; text-align: center; padding: 40px 20px 28px; margin-bottom: 28px; }
.hero-glow {
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at 50% 50%, rgba(0,234,255,0.06), transparent 70%);
  pointer-events: none;
}
.hero-title {
  font-size: 2.4rem; font-weight: 700; letter-spacing: 0.1em;
  color: #fff;
  text-shadow: 0 2px 4px rgba(0,0,0,0.8), 0 0 20px rgba(0,234,255,0.4), 0 0 50px rgba(0,234,255,0.2);
  font-family: 'Share Tech Mono', monospace;
  animation: heroGlow 3s infinite alternate;
}
@keyframes heroGlow {
  0%  { text-shadow: 0 2px 4px rgba(0,0,0,0.8), 0 0 14px rgba(0,234,255,0.3); }
  100%{ text-shadow: 0 2px 4px rgba(0,0,0,0.8), 0 0 28px rgba(0,234,255,0.6), 0 0 70px rgba(0,234,255,0.2); }
}
.hero-sub { font-size: 0.78rem; color: var(--text-dim); letter-spacing: 0.18em; text-transform: uppercase; margin-top: 10px; text-shadow: 0 1px 4px rgba(0,0,0,0.6); }

/* ── LIVE BANNER ── */
.live-banner {
  display: flex; align-items: center; gap: 12px;
  background: rgba(0,0,0,0.55);
  border: 2px solid rgba(0,234,255,0.5);
  border-radius: 12px;
  padding: 14px 22px;
  margin-bottom: 24px;
  font-weight: 600; font-size: 0.88rem; letter-spacing: 0.05em;
  backdrop-filter: blur(14px);
  box-shadow:
    0 0 18px rgba(0,234,255,0.15),
    0 0 40px rgba(0,234,255,0.06),
    inset 0 0 20px rgba(0,234,255,0.04);
  color: #fff;
  text-shadow: 0 0 6px rgba(0,234,255,0.4), 0 1px 3px rgba(0,0,0,0.8);
  animation: bannerPulse 2.5s infinite alternate;
}
@keyframes bannerPulse {
  0%  { box-shadow: 0 0 14px rgba(0,234,255,0.12), inset 0 0 12px rgba(0,234,255,0.03); border-color: rgba(0,234,255,0.4); }
  100%{ box-shadow: 0 0 32px rgba(0,234,255,0.28), inset 0 0 24px rgba(0,234,255,0.06); border-color: rgba(0,234,255,0.75); }
}
.live-banner-dot {
  width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0;
  background: var(--accent); box-shadow: 0 0 10px var(--accent);
  animation: dotBlink 1.4s infinite;
}
@keyframes dotBlink { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.3;transform:scale(0.6)} }
.live-banner-icon { font-size: 1.2rem; flex-shrink: 0; }
.live-banner-text { flex: 1; font-size: 0.82rem; font-family: 'Share Tech Mono', monospace; }
.live-banner-badge {
  font-size: 0.62rem; font-weight: 900; letter-spacing: 0.2em;
  padding: 3px 10px; border-radius: 20px;
  background: rgba(0,234,255,0.12); border: 1.5px solid rgba(0,234,255,0.5);
  color: var(--accent); text-shadow: 0 0 8px var(--accent);
  animation: badgePulse 1.4s infinite alternate; flex-shrink: 0;
}
@keyframes badgePulse { 0%{opacity:0.7;box-shadow:0 0 6px rgba(0,234,255,0.2)} 100%{opacity:1;box-shadow:0 0 16px rgba(0,234,255,0.5)} }

/* ── TOKEN BAR ── */
.token-bar { display: flex; align-items: center; gap: 12px; padding: 10px 18px; margin-bottom: 22px; flex-wrap: wrap; }
.token-select {
  background: rgba(0,0,0,0.6); border: 1.5px solid rgba(255,255,255,0.2);
  color: #fff; border-radius: 8px; padding: 5px 10px;
  font-size: 0.82rem; outline: none; cursor: pointer; font-family: inherit;
}
.token-select:focus { border-color: var(--accent); box-shadow: 0 0 10px rgba(0,234,255,0.25); }
.token-fee { font-size: 0.72rem; color: var(--text-dim); font-weight: 600; }
.allowance-badge {
  font-size: 0.7rem; color: #fff;
  background: rgba(0,234,255,0.08); border: 1px solid rgba(0,234,255,0.3);
  border-radius: 20px; padding: 3px 10px; margin-left: auto;
}
.token-warning {
  background: rgba(255,49,49,0.08); border: 1.5px solid rgba(255,49,49,0.3);
  border-radius: 12px; padding: 12px 18px; color: var(--red-neon); font-size: 0.82rem; margin-bottom: 20px;
}
.token-warning code { background: rgba(255,49,49,0.15); padding: 2px 6px; border-radius: 4px; font-size: 0.78rem; }

/* ── STATS ── */
.stats { display: grid; grid-template-columns: repeat(4,1fr); gap: 14px; margin-bottom: 24px; }
.stat-card { padding: 16px; display: flex; align-items: center; gap: 14px; cursor: default; }
.stat-icon { font-size: 1.8rem; width: 44px; text-align: center; flex-shrink: 0; }
.stat-lbl { font-size: 0.62rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.12em; margin-bottom: 4px; text-shadow: 0 1px 3px rgba(0,0,0,0.6); }
.stat-val { font-size: 1rem; font-weight: 700; color: #fff; text-shadow: 0 0 8px rgba(0,234,255,0.35), 0 1px 3px rgba(0,0,0,0.6); }

/* ── MAIN GRID ── */
.main-grid { display: grid; grid-template-columns: repeat(2,1fr); gap: 20px; }
.card { overflow: hidden; }
.card-hdr {
  padding: 14px 20px; font-size: 0.8rem; font-weight: 700;
  letter-spacing: 0.15em; text-transform: uppercase;
  color: #fff; text-shadow: 0 0 8px rgba(0,234,255,0.4), 0 1px 3px rgba(0,0,0,0.7);
  background: rgba(0,234,255,0.04);
  border-bottom: 1.5px solid rgba(255,255,255,0.12);
  font-family: 'Share Tech Mono', monospace;
}
.joker-hdr { color: var(--neon-pale); text-shadow: 0 0 10px rgba(0,234,255,0.3), 0 1px 3px rgba(0,0,0,0.8); }
.card-body { padding: 20px; display: flex; flex-direction: column; gap: 14px; }

/* ── FIELDS ── */
.field-group { display: flex; flex-direction: column; gap: 7px; }
.field-lbl { font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.12em; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
.quick-amounts { display: flex; gap: 7px; }
.quick-btn { padding: 6px 12px!important; font-size: 0.78rem!important; border-radius: 8px!important; }
.field-row { display: flex; gap: 8px; }
.field-inp {
  flex: 1; padding: 10px 14px;
  background: rgba(0,0,0,0.6); border: 1.5px solid rgba(255,255,255,0.18);
  border-radius: 10px; color: #fff; font-size: 0.9rem; outline: none;
  transition: all 0.2s; font-family: 'Share Tech Mono', monospace;
  text-shadow: 0 1px 3px rgba(0,0,0,0.4);
}
.field-inp:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(0,234,255,0.12), 0 0 14px rgba(0,234,255,0.15); }
.field-inp::placeholder { color: var(--text-ghost); }

/* ── APPROVE FLOW ── */
.approve-flow { display: flex; align-items: center; gap: 8px; padding: 8px 12px; font-size: 0.72rem; }
.flow-step { display: flex; align-items: center; gap: 5px; color: var(--text-dim); flex: 1; justify-content: center; }
.flow-step.active { color: #fff; font-weight: 700; }
.flow-step.done { color: var(--accent); font-weight: 700; }
.flow-num {
  width: 18px; height: 18px; border-radius: 50%;
  background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.25);
  display: flex; align-items: center; justify-content: center; font-size: 0.65rem; font-weight: 700; flex-shrink: 0;
}
.flow-step.active .flow-num { background: rgba(0,234,255,0.2); border-color: var(--accent); }
.flow-step.done .flow-num { background: var(--accent); color: #000; border-color: var(--accent); }
.flow-arrow { color: var(--text-dim); font-size: 0.8rem; flex-shrink: 0; }

/* ── DONATE ── */
.donate-section { display: flex; flex-direction: column; gap: 6px; padding: 10px; }
.donate-label { font-size: 0.68rem; color: var(--text-dim); text-align: center; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }

/* ── BUTTONS ── */
.btn {
  padding: 10px 18px; border-radius: 10px; border: none;
  font-size: 0.85rem; font-weight: 700; cursor: pointer; transition: all 0.18s;
  white-space: nowrap; letter-spacing: 0.06em; font-family: 'Rajdhani', monospace;
}
.btn:disabled { opacity: 0.3; cursor: not-allowed; transform: none!important; box-shadow: none!important; }
.btn:active:not(:disabled) { transform: scale(0.97)!important; }
.full { width: 100%; }
.action-btn { display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 0.875rem; }
.btn-icon { font-size: 1.1em; display: flex; align-items: center; }
.spin-sm {
  width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.15);
  border-top-color: #fff; border-radius: 50%;
  animation: spin 0.7s linear infinite; display: inline-block;
}
@keyframes spin { to{ transform: rotate(360deg) } }

.btn-neon {
  background: rgba(0,234,255,0.08);
  border: 2px solid rgba(0,234,255,0.6);
  color: #fff;
  text-shadow: 0 0 8px rgba(0,234,255,0.5), 0 1px 3px rgba(0,0,0,0.6);
  box-shadow: 0 0 12px rgba(0,234,255,0.15), inset 0 0 8px rgba(0,234,255,0.05);
}
.btn-neon:hover:not(:disabled) {
  background: rgba(0,234,255,0.14);
  border-color: var(--accent);
  box-shadow: 0 0 24px rgba(0,234,255,0.4), inset 0 0 14px rgba(0,234,255,0.08);
  transform: translateY(-2px);
}
.btn-outline {
  background: transparent; color: var(--neon-pale);
  border: 1.5px solid rgba(224,247,250,0.35);
  text-shadow: 0 1px 3px rgba(0,0,0,0.6);
}
.btn-outline:hover:not(:disabled) {
  background: rgba(224,247,250,0.06); border-color: var(--neon-pale);
  box-shadow: 0 0 16px rgba(224,247,250,0.18); transform: translateY(-2px);
}
.btn-ghost {
  background: rgba(255,255,255,0.04);
  color: var(--text-dim); border: 1.5px solid rgba(255,255,255,0.14);
}
.btn-ghost:hover:not(:disabled) {
  border-color: rgba(255,255,255,0.4); color: #fff; transform: translateY(-1px);
}
.btn-red {
  background: rgba(255,49,49,0.08); border: 1.5px solid rgba(255,49,49,0.5);
  color: var(--red-neon); text-shadow: 0 0 8px var(--red-neon), 0 1px 3px rgba(0,0,0,0.5);
  box-shadow: 0 0 10px rgba(255,49,49,0.12);
}
.btn-red:hover:not(:disabled) {
  background: rgba(255,49,49,0.15); box-shadow: 0 0 22px rgba(255,49,49,0.35); transform: translateY(-2px);
}

/* ── VAULT ── */
.vault-balance-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; }

/* ── MEMBERSHIP ── */
.member-status { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.member-row { display: flex; justify-content: space-between; align-items: center; }
.member-lbl { font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.1em; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
.member-val { font-size: 0.82rem; color: #fff; font-weight: 600; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
.badge-active {
  background: rgba(0,234,255,0.10); color: #fff;
  border: 1.5px solid rgba(0,234,255,0.5);
  padding: 3px 12px; border-radius: 20px; font-size: 0.72rem; font-weight: 700;
  text-shadow: 0 0 8px rgba(0,234,255,0.5), 0 1px 3px rgba(0,0,0,0.6);
  box-shadow: 0 0 10px rgba(0,234,255,0.15);
}
.badge-inactive {
  background: rgba(255,49,49,0.10); color: var(--red-neon);
  border: 1.5px solid rgba(255,49,49,0.4);
  padding: 3px 12px; border-radius: 20px; font-size: 0.72rem; font-weight: 700;
}

/* ── NFT ── */
.nft-display { padding: 24px; display: flex; align-items: center; justify-content: center; min-height: 100px; }
.nft-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
.nft-lock { font-size: 2.2rem; opacity: 0.3; filter: drop-shadow(0 0 8px rgba(0,234,255,0.25)); }
.nft-empty-txt { font-size: 0.88rem; color: var(--text-dim); font-weight: 600; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
.nft-empty-hint { font-size: 0.7rem; color: var(--text-ghost); }
.nft-found { display: flex; flex-direction: column; align-items: center; gap: 7px; text-align: center; }
.nft-emoji { font-size: 2.5rem; filter: drop-shadow(0 0 18px rgba(0,234,255,0.5)); animation: nftFloat 3s infinite ease-in-out; }
@keyframes nftFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
.nft-id { font-size: 1rem; font-weight: 700; color: #fff; text-shadow: 0 0 12px rgba(0,234,255,0.5), 0 1px 3px rgba(0,0,0,0.6); }
.nft-net { font-size: 0.68rem; color: var(--text-dim); letter-spacing: 0.12em; text-transform: uppercase; }

/* ── ORACLE BOX ── */
.oracle-box { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; }
.oracle-lbl { font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.1em; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
.oracle-val { font-size: 0.9rem; font-weight: 700; color: #fff; text-shadow: 0 0 8px rgba(0,234,255,0.35), 0 1px 3px rgba(0,0,0,0.6); }
.oracle-addr { font-size: 0.72rem; color: var(--neon-pale); font-family: 'Share Tech Mono', monospace; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }

/* ── JOKER STATS ── */
.joker-stats-row { display: grid; grid-template-columns: repeat(4,1fr); gap: 10px; }
.joker-stat { padding: 14px 10px; text-align: center; }
.joker-stat-icon { font-size: 1.3rem; margin-bottom: 4px; }
.joker-stat-lbl { font-size: 0.6rem; font-weight: 700; letter-spacing: 0.1em; margin-bottom: 5px; text-transform: uppercase; color: var(--text-dim); text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
.joker-stat-val { font-size: 0.95rem; font-weight: 900; color: #fff; text-shadow: 0 0 8px rgba(0,234,255,0.35), 0 1px 3px rgba(0,0,0,0.6); }

.joker-paused-banner {
  background: rgba(255,49,49,0.08); border: 1.5px solid rgba(255,49,49,0.35);
  border-radius: 10px; padding: 10px 16px; color: var(--red-neon); font-size: 0.8rem; font-weight: 600; text-align: center;
}
.joker-bet-grid { display: flex; flex-wrap: wrap; gap: 8px; }
.joker-bet-btn {
  padding: 9px 16px; background: rgba(0,0,0,0.55);
  border: 1.5px solid rgba(255,255,255,0.15); border-radius: 9px;
  color: var(--text-dim); font-size: 0.82rem; font-weight: 700; cursor: pointer;
  transition: all 0.15s; font-family: 'Share Tech Mono', monospace;
}
.joker-bet-btn:hover:not(:disabled) { background: rgba(0,234,255,0.08); border-color: rgba(0,234,255,0.55); color: #fff; transform: translateY(-1px); }
.joker-bet-btn.active {
  background: rgba(0,234,255,0.12); border-color: var(--accent);
  box-shadow: 0 0 14px rgba(0,234,255,0.25); color: #fff; text-shadow: 0 0 8px rgba(0,234,255,0.5);
}
.joker-bet-btn:disabled { opacity: 0.3; cursor: not-allowed; }

/* ── SLOT MACHINE ── */
.slot-machine { padding: 18px; text-align: center; }
.slot-label {
  font-size: 0.72rem; font-weight: 700; color: #fff;
  letter-spacing: 0.18em; text-transform: uppercase; margin-bottom: 5px;
  text-shadow: 0 0 8px rgba(0,234,255,0.4), 0 1px 3px rgba(0,0,0,0.7);
  font-family: 'Share Tech Mono', monospace;
}
.slot-hint { font-size: 0.64rem; color: var(--text-dim); letter-spacing: 0.08em; margin-bottom: 12px; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
.slot-reels {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  background: rgba(0,0,0,0.55); border: 1.5px solid rgba(255,255,255,0.10);
  border-radius: 12px; padding: 12px; margin-bottom: 10px;
}
.reel {
  width: 80px; height: 56px; display: flex; align-items: center; justify-content: center;
  border-radius: 10px; border: 1.5px solid transparent;
  transition: all 0.12s; flex-shrink: 0;
}
.reel-label { font-size: 0.76rem; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; user-select: none; font-family: 'Share Tech Mono', monospace; }
.slot-reels.spinning .reel { animation: reelSpin 0.09s infinite; }
@keyframes reelSpin { 0%{transform:translateY(-5px);opacity:0.2} 50%{transform:translateY(0);opacity:1} 100%{transform:translateY(5px);opacity:0.2} }
.reel-sep { color: rgba(255,255,255,0.15); font-size: 1.4rem; flex-shrink: 0; }
.slot-result {
  font-size: 0.9rem; font-weight: 700; color: #fff;
  text-shadow: 0 0 14px rgba(0,234,255,0.6), 0 1px 3px rgba(0,0,0,0.8);
  margin-bottom: 10px; animation: pop 0.35s ease;
}
@keyframes pop { 0%{transform:scale(0.6);opacity:0} 100%{transform:scale(1);opacity:1} }
.token-strip { display: flex; flex-wrap: wrap; gap: 5px; justify-content: center; margin-top: 10px; }
.token-chip {
  font-size: 0.58rem; font-weight: 700; letter-spacing: 0.06em;
  padding: 2px 7px; border-radius: 20px; border: 1px solid transparent; text-transform: uppercase;
  font-family: 'Share Tech Mono', monospace;
}

/* ── PIANO ── */
.piano-player { padding: 14px; }
.piano-label { font-size: 0.72rem; font-weight: 700; color: #fff; letter-spacing: 0.18em; text-transform: uppercase; margin-bottom: 10px; text-shadow: 0 0 8px rgba(0,234,255,0.35), 0 1px 3px rgba(0,0,0,0.6); }
.piano-row { display: flex; align-items: center; gap: 14px; }
.piano-btn { padding: 9px 16px; }
.piano-vis { display: flex; align-items: flex-end; gap: 3px; height: 32px; flex: 1; }
.pbar { width: 5px; background: rgba(255,255,255,0.10); border-radius: 2px; height: 4px; transition: all 0.1s; }
.piano-vis.active .pbar { animation: audioVis 0.5s infinite ease-in-out alternate; }
@keyframes audioVis {
  0%  { height: 4px; background: rgba(255,255,255,0.10); }
  100%{ height: 28px; background: var(--accent); box-shadow: 0 0 8px var(--accent); }
}

/* ── BOTTOM BAR ── */
.bottom-bar {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 200;
  background: rgba(0,0,0,0.96) !important;
  border-radius: 0 !important;
  border-bottom: none; border-left: none; border-right: none;
  border-top: 2px solid rgba(255,255,255,0.12);
  backdrop-filter: blur(24px);
  box-shadow: 0 -4px 48px rgba(0,234,255,0.08);
}
.bb-glow {
  position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: linear-gradient(90deg, transparent, var(--accent), #fff, var(--accent), transparent);
  animation: glowLine 3s infinite linear;
}
@keyframes glowLine { 0%{opacity:0.4} 50%{opacity:1} 100%{opacity:0.4} }
.bb-inner { max-width: 1160px; margin: 0 auto; padding: 12px 20px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.bb-title {
  font-size: 0.76rem; font-weight: 700; letter-spacing: 0.12em;
  color: #fff; text-shadow: 0 0 8px rgba(0,234,255,0.35), 0 1px 3px rgba(0,0,0,0.8);
  text-transform: uppercase; font-family: 'Share Tech Mono', monospace;
}
.bb-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; }

/* ── MODALS ── */
.modal-overlay {
  position: fixed; inset: 0; z-index: 500;
  background: rgba(0,0,0,0.92); backdrop-filter: blur(12px);
  display: flex; align-items: center; justify-content: center; padding: 16px;
}
.modal-box {
  background: rgba(0,0,0,0.85);
  border: 2px solid rgba(255,255,255,0.2); border-radius: 18px; overflow: hidden;
  box-shadow: 0 0 60px rgba(0,234,255,0.18), inset 0 0 40px rgba(0,234,255,0.03);
  backdrop-filter: blur(20px);
  min-width: 340px; max-width: 520px; width: 100%; animation: modalIn 0.22s ease;
}
@keyframes modalIn { 0%{transform:scale(0.9);opacity:0} 100%{transform:scale(1);opacity:1} }
.modal-hdr {
  display: flex; align-items: center; justify-content: space-between; padding: 14px 18px;
  background: rgba(0,234,255,0.04); border-bottom: 1.5px solid rgba(255,255,255,0.12);
  font-size: 0.85rem; font-weight: 700; color: #fff;
  text-shadow: 0 0 8px rgba(0,234,255,0.4), 0 1px 3px rgba(0,0,0,0.7); letter-spacing: 0.1em;
}
.modal-close {
  background: rgba(255,255,255,0.06); border: 1.5px solid rgba(255,255,255,0.2); color: #fff;
  width: 28px; height: 28px; border-radius: 8px; cursor: pointer; font-size: 0.85rem;
  display: flex; align-items: center; justify-content: center; transition: all 0.15s;
}
.modal-close:hover { background: rgba(0,234,255,0.15); box-shadow: 0 0 12px rgba(0,234,255,0.3); border-color: var(--accent); }
.modal-body { padding: 20px; display: flex; flex-direction: column; gap: 16px; }
.buy-amount-section { display: flex; flex-direction: column; gap: 10px; }
.buy-amount-label { font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.1em; }
.quick-buy-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 7px; }
.quick-buy-btn {
  padding: 8px 4px; background: rgba(0,0,0,0.6); border: 1.5px solid rgba(255,255,255,0.14);
  border-radius: 9px; color: var(--text-dim); font-size: 0.8rem; font-weight: 700;
  cursor: pointer; transition: all 0.15s; font-family: 'Share Tech Mono', monospace;
}
.quick-buy-btn:hover { background: rgba(0,234,255,0.08); border-color: rgba(0,234,255,0.45); color: #fff; transform: translateY(-1px); }
.quick-buy-btn.active { background: rgba(0,234,255,0.12); border-color: var(--accent); color: #fff; box-shadow: 0 0 12px rgba(0,234,255,0.2); }
.custom-amount-row { display: flex; align-items: center; gap: 10px; }
.custom-amount-label { font-size: 0.72rem; color: var(--text-dim); white-space: nowrap; }
.custom-amount-input-wrap { position: relative; display: flex; align-items: center; }
.dollar-prefix { position: absolute; left: 10px; color: #fff; font-weight: 700; font-size: 0.9rem; pointer-events: none; }
.custom-amount-input {
  padding: 8px 12px 8px 24px; background: rgba(0,0,0,0.6);
  border: 1.5px solid rgba(255,255,255,0.18); border-radius: 9px;
  color: #fff; font-size: 0.9rem; outline: none; width: 110px;
  font-family: 'Share Tech Mono', monospace;
}
.custom-amount-input:focus { border-color: var(--accent); box-shadow: 0 0 10px rgba(0,234,255,0.18); }
.bridge-info { background: rgba(0,234,255,0.03); border: 1px solid rgba(255,255,255,0.10); border-radius: 10px; padding: 12px 16px; }
.bridge-info-title { font-size: 0.88rem; font-weight: 700; color: #fff; margin-bottom: 4px; text-shadow: 0 0 8px rgba(0,234,255,0.3), 0 1px 3px rgba(0,0,0,0.7); }
.bridge-info-sub { font-size: 0.72rem; color: var(--text-dim); }
.bridge-links { display: flex; flex-direction: column; gap: 8px; }
.bridge-link-card {
  display: flex; align-items: center; gap: 12px;
  background: rgba(0,0,0,0.5); border: 1.5px solid rgba(255,255,255,0.10);
  border-radius: 10px; padding: 12px 14px; text-decoration: none; transition: all 0.18s;
}
.bridge-link-card:hover { border-color: rgba(0,234,255,0.5); background: rgba(0,234,255,0.05); transform: translateX(3px); box-shadow: 0 0 14px rgba(0,234,255,0.12); }
.near-card:hover { border-color: rgba(168,255,191,0.5); background: rgba(168,255,191,0.04); }
.bridge-link-icon { font-size: 1.3rem; flex-shrink: 0; width: 30px; text-align: center; }
.bridge-link-name { font-size: 0.82rem; font-weight: 700; color: #fff; margin-bottom: 2px; text-shadow: 0 1px 3px rgba(0,0,0,0.6); }
.bridge-link-url { font-size: 0.65rem; color: var(--text-dim); }
.bridge-link-arrow { margin-left: auto; color: #fff; font-size: 1rem; flex-shrink: 0; }
.bridge-note { background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.08); border-radius: 9px; padding: 10px 14px; font-size: 0.7rem; color: var(--text-dim); line-height: 1.5; }
.near-note { border-color: rgba(168,255,191,0.08); }

/* ── RESPONSIVE ── */
@media(max-width:900px){
  .stats{grid-template-columns:repeat(2,1fr)}
  .main-grid{grid-template-columns:1fr}
  .hero-title{font-size:1.7rem}
  .reel{width:68px}
  .joker-stats-row{grid-template-columns:repeat(2,1fr)}
}
@media(max-width:600px){
  .header{padding:10px 12px;gap:8px}
  .price-chip{display:none}
  .hero-title{font-size:1.2rem}
  .stats{gap:8px}
  .root{padding-bottom:185px}
  .reel{width:58px;height:50px}
  .reel-label{font-size:0.65rem}
  .joker-stats-row{grid-template-columns:repeat(2,1fr)}
  .live-banner{font-size:0.72rem;padding:10px 14px}
  .live-banner-text{font-size:0.68rem}
}
`;
