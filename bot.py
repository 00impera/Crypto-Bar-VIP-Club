import os
import sys
import asyncio
import threading
from http.server import HTTPServer, BaseHTTPRequestHandler
import logging
from datetime import datetime, timezone
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup, BotCommand
from telegram.ext import Application, CommandHandler, CallbackQueryHandler, ContextTypes, MessageHandler, filters

logging.basicConfig(format="%(asctime)s - %(name)s - %(levelname)s - %(message)s", level=logging.INFO)
logger = logging.getLogger(__name__)

# ══════════════════════════════════════════════════════════════════
#  CONFIG
# ══════════════════════════════════════════════════════════════════

BOT_TOKEN    = os.environ.get("BOT_TOKEN", "")
SITE_URL     = os.environ.get("SITE_URL", "https://crypto-bar-vip-club.pages.dev/")
BOT_USERNAME = "@CRIPTOBARVIPCLUB_BOT"
BOT_LINK     = "https://t.me/CRIPTOBARVIPCLUB_BOT"

if not BOT_TOKEN:
    logger.error("BOT_TOKEN environment variable is not set. Exiting.")
    sys.exit(1)

# ── Chain ──────────────────────────────────────────────────────────
CHAIN_NAME   = "Monad"
CHAIN_ID     = 143
CHAIN_RPC    = "https://rpc.monad.xyz"
NATIVE_TOKEN = "MON"
EXPLORER     = "https://monadexplorer.io/address"

# ── Contracts ──────────────────────────────────────────────────────
GAS_BADGE_NFT = "0x4eA9a801e08f9fD15A56132FD17aFE12b58E8213"
GAS_SYSTEM    = "0xF5fE634114751Ef4E71799f3dD4491223416E5df"
MOCK_ORACLE   = "0xA7E859672013d5D0605dE5002115BE4e5a3340E0"
JOKER777_SLOT = "0xE538Abc2a84e51b68d7EE84d8b10E3DF8F9Cf968"

# ── NFT Badge images from your GitHub repo ────────────────────────
REPO_RAW   = "https://raw.githubusercontent.com/00impera/Crypto-Bar-VIP-Club/dbfc8d24ae665161318111b21d7c9df103dc5582"
IMG_HIDDEN  = REPO_RAW + "/hidden.png"
IMG_REVEALED = REPO_RAW + "/revealed.png"

# ── Token slot collection (mirrors DApp reels) ─────────────────────
COLLECTION = [
    (0,  "USDC"),
    (1,  "WMON"),
    (2,  "AUSD"),
    (3,  "WBTC"),
    (4,  "cbBTC"),
    (5,  "WETH"),
    (6,  "USDT0"),
    (7,  "wstETH"),
    (8,  "APR"),
    (9,  "aprMON"),
    (10, "DUST"),
    (11, "LV"),
    (12, "BOB"),
]

# ── Promo countdown (47-min stagger per token) ─────────────────────
SALE_BASE_TS = datetime(2026, 5, 5, 0, 0, 0, tzinfo=timezone.utc).timestamp()

def get_sale_end(token_id: int) -> float:
    return SALE_BASE_TS + token_id * 47 * 60

def format_countdown(token_id: int) -> str:
    now  = datetime.now(timezone.utc).timestamp()
    left = get_sale_end(token_id) - now
    if left <= 0:
        return "PROMO ENDED"
    d = int(left // 86400)
    h = int((left % 86400) // 3600)
    m = int((left % 3600) // 60)
    s = int(left % 60)
    parts = []
    if d > 0:
        parts.append(f"{d}d")
    parts += [f"{h:02d}h", f"{m:02d}m", f"{s:02d}s"]
    return "PROMO ENDS IN: " + " ".join(parts)

def sale_end_str(token_id: int) -> str:
    dt = datetime.fromtimestamp(get_sale_end(token_id), tz=timezone.utc)
    return dt.strftime("%Y-%m-%d %H:%M UTC")

def short(addr: str) -> str:
    return addr[:6] + "..." + addr[-4:] if len(addr) > 12 else addr

def exp(addr: str) -> str:
    return f"{EXPLORER}/{addr}"

LOGO = "⛽ CRIPTO GAS POMP VIP CLUB ⛽"
LINE = "━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ══════════════════════════════════════════════════════════════════
#  KEYBOARDS
# ══════════════════════════════════════════════════════════════════

def main_keyboard():
    return InlineKeyboardMarkup([
        [
            InlineKeyboardButton("🎰 Joker777 Slot",   callback_data="slot"),
            InlineKeyboardButton("⛽ Gas Pump",         callback_data="gaspump"),
        ],
        [
            InlineKeyboardButton("🎟 NFT Badge",        callback_data="nftbadge"),
            InlineKeyboardButton("💰 Vault Info",       callback_data="vault"),
        ],
        [
            InlineKeyboardButton("💎 Token Slots",      callback_data="browse"),
            InlineKeyboardButton("📈 Oracle / Price",   callback_data="oracle"),
        ],
        [
            InlineKeyboardButton("🌉 Bridge & Swap",    callback_data="bridge"),
            InlineKeyboardButton("🔗 Contracts",        callback_data="contracts"),
        ],
        [
            InlineKeyboardButton("📖 About the Club",   callback_data="about"),
            InlineKeyboardButton("💰 How to Buy",       callback_data="howto"),
        ],
        [
            InlineKeyboardButton("🎹 Piano Bar 🍺",     callback_data="pianobar"),
            InlineKeyboardButton("❓ Help",              callback_data="help"),
        ],
        [InlineKeyboardButton("🌐 Open DApp", url=SITE_URL)],
    ])

def back_kb():
    return InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ Back to Menu", callback_data="menu")]])

def token_list_keyboard(page=0):
    per_page = 6
    start    = page * per_page
    end      = min(start + per_page, len(COLLECTION))
    rows     = []
    chunk    = COLLECTION[start:end]
    for i in range(0, len(chunk), 2):
        row = []
        for tid, sym in chunk[i:i+2]:
            row.append(InlineKeyboardButton(f"#{tid} {sym}", callback_data=f"token_{tid}"))
        rows.append(row)
    nav = []
    if page > 0:
        nav.append(InlineKeyboardButton("◀️ Prev", callback_data=f"page_{page-1}"))
    if end < len(COLLECTION):
        nav.append(InlineKeyboardButton("Next ▶️", callback_data=f"page_{page+1}"))
    if nav:
        rows.append(nav)
    rows.append([InlineKeyboardButton("⬅️ Back", callback_data="menu")])
    return InlineKeyboardMarkup(rows)

def token_detail_keyboard(token_id: int, page=0):
    return InlineKeyboardMarkup([
        [InlineKeyboardButton(f"🚀 Open DApp — Token #{token_id}", url=f"{SITE_URL}#token={token_id}")],
        [InlineKeyboardButton("🔄 Refresh Countdown", callback_data=f"token_{token_id}")],
        [InlineKeyboardButton("⬅️ Back to List",       callback_data=f"browse_p{page}")],
    ])

def nft_keyboard():
    return InlineKeyboardMarkup([
        [InlineKeyboardButton("🔒 View Hidden Badge",   callback_data="nft_hidden")],
        [InlineKeyboardButton("✨ View Revealed Badge", callback_data="nft_revealed")],
        [InlineKeyboardButton("🌐 Mint Badge (Buy Membership)", url=SITE_URL)],
        [
            InlineKeyboardButton("🔍 Explorer", url=exp(GAS_BADGE_NFT)),
            InlineKeyboardButton("⬅️ Back",     callback_data="menu"),
        ],
    ])

# ══════════════════════════════════════════════════════════════════
#  HELPERS
# ══════════════════════════════════════════════════════════════════

def is_callback(update: Update) -> bool:
    return update.callback_query is not None

async def reply_or_edit(update: Update, text: str, kb, preview=False):
    if update.callback_query:
        await update.callback_query.edit_message_text(
            text, parse_mode="Markdown", reply_markup=kb,
            disable_web_page_preview=not preview
        )
    else:
        await update.message.reply_text(
            text, parse_mode="Markdown", reply_markup=kb,
            disable_web_page_preview=not preview
        )

# ══════════════════════════════════════════════════════════════════
#  COMMAND / SECTION HANDLERS
# ══════════════════════════════════════════════════════════════════

async def start(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user.first_name or "Fren"
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"Welcome, *{user}*!\n\n"
        f"The official bot for the **Cripto Gas Pomp VIP Club** on Monad Network.\n\n"
        f"🎰 *Joker777* — real on-chain slot machine\n"
        f"⛽ *Gas Pump* — membership + gas rewards\n"
        f"🎟 *NFT Badges* — hidden & revealed states\n"
        f"💰 *Vault* — deposit, withdraw, donate\n"
        f"📈 *Oracle* — live MON/USD price feed\n"
        f"🎹 *Piano Bar* — chill vibes 🍺\n\n"
        f"⛓️ Chain: Monad (ID `{CHAIN_ID}`)\n"
        f"🌐 {SITE_URL}\n\n"
        f"👇 *Choose an option:*"
    )
    # Try sending with the revealed badge image as logo
    try:
        await update.message.reply_photo(
            photo=IMG_REVEALED,
            caption=text,
            parse_mode="Markdown",
            reply_markup=main_keyboard(),
        )
    except Exception:
        await update.message.reply_text(
            text, parse_mode="Markdown",
            reply_markup=main_keyboard(),
            disable_web_page_preview=True,
        )

async def browse_cmd(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    await reply_or_edit(update,
        f"*{LOGO}*\n{LINE}\n\n💎 *Token Slots* — tap any to see details & promo timer:",
        token_list_keyboard(0),
    )

async def show_slot(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"🎰 *JOKER777 SLOT MACHINE*\n\n"
        f"Spin to win real MON on-chain!\n\n"
        f"⚡ *How it works:*\n"
        f"1. Connect wallet on the DApp\n"
        f"2. Select a bet amount (in MON)\n"
        f"3. Hit *SPIN* — tx goes on-chain\n"
        f"4. Win up to the multiplier × your bet\n"
        f"5. JACKPOT chance on every spin!\n\n"
        f"🏆 Jackpot Pool — grows with every spin\n"
        f"🎯 Win Chance — read from contract live\n"
        f"💥 Jackpot Chance — rare & huge payout\n"
        f"✖️ Win Multiplier — configurable by owner\n\n"
        f"📄 Contract:\n`{JOKER777_SLOT}`"
    )
    kb = InlineKeyboardMarkup([
        [InlineKeyboardButton("🎰 Play Joker777 Now", url=SITE_URL)],
        [InlineKeyboardButton("🔍 Contract Explorer", url=exp(JOKER777_SLOT))],
        [InlineKeyboardButton("⬅️ Back to Menu",      callback_data="menu")],
    ])
    await reply_or_edit(update, text, kb)

async def show_gaspump(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"⛽ *GAS PUMP MEMBERSHIP*\n\n"
        f"Buy a membership and claim free gas rewards!\n\n"
        f"🎟 *Benefits:*\n"
        f"• Periodic MON gas rewards (claimGas)\n"
        f"• NFT Badge minted automatically on purchase\n"
        f"• Vault deposit & withdraw access\n"
        f"• Minimum deposit: ~$50 USD equivalent\n\n"
        f"💳 *How to buy:*\n"
        f"1. Connect wallet on DApp\n"
        f"2. Select an accepted ERC-20 token\n"
        f"3. Approve the membership fee amount\n"
        f"4. Click *Buy Membership*\n"
        f"5. NFT Badge minted + gas claiming enabled!\n\n"
        f"📄 Gas System:\n`{GAS_SYSTEM}`\n\n"
        f"🎟 Badge NFT:\n`{GAS_BADGE_NFT}`"
    )
    kb = InlineKeyboardMarkup([
        [InlineKeyboardButton("⛽ Buy Membership Now",    url=SITE_URL)],
        [InlineKeyboardButton("🔍 Gas System Explorer",  url=exp(GAS_SYSTEM))],
        [InlineKeyboardButton("🎟 NFT Badge Explorer",   url=exp(GAS_BADGE_NFT))],
        [InlineKeyboardButton("⬅️ Back to Menu",         callback_data="menu")],
    ])
    await reply_or_edit(update, text, kb)

async def show_vault(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"💰 *VAULT SYSTEM*\n\n"
        f"Deposit ERC-20 tokens to your personal vault\n"
        f"and withdraw anytime.\n\n"
        f"📥 *Deposit:*\n"
        f"• Approve the ERC-20 token amount\n"
        f"• Deposit into the Gas System vault\n"
        f"• Minimum ~$50 USD equivalent required\n\n"
        f"📤 *Withdraw:*\n"
        f"• Withdraw your tokens at any time\n\n"
        f"❤️ *Donate (no approve needed):*\n"
        f"• Send 0.01 MON directly to Gas Pool\n"
        f"• Supports community gas rewards\n\n"
        f"⛽ *Claim Gas Rewards:*\n"
        f"• Active members claim MON periodically\n"
        f"• Cooldown enforced between claims\n\n"
        f"📄 Contract:\n`{GAS_SYSTEM}`"
    )
    kb = InlineKeyboardMarkup([
        [InlineKeyboardButton("💰 Open Vault on DApp", url=SITE_URL)],
        [InlineKeyboardButton("🔍 View Contract",      url=exp(GAS_SYSTEM))],
        [InlineKeyboardButton("⬅️ Back to Menu",       callback_data="menu")],
    ])
    await reply_or_edit(update, text, kb)

async def show_oracle(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"📈 *PRICE ORACLE*\n\n"
        f"Live MON/USD price feed powering the DApp.\n\n"
        f"🔧 *Role:*\n"
        f"• Validates USD value of deposits\n"
        f"• Ensures membership activates only when\n"
        f"  deposit meets the minimum (~$50 USD)\n"
        f"• Price readable on-chain via getPrice()\n\n"
        f"📄 Contract:\n`{MOCK_ORACLE}`\n\n"
        f"⛓️ Network: Monad (ID {CHAIN_ID})"
    )
    kb = InlineKeyboardMarkup([
        [InlineKeyboardButton("🔍 Oracle on Explorer", url=exp(MOCK_ORACLE))],
        [InlineKeyboardButton("🌐 Open DApp",           url=SITE_URL)],
        [InlineKeyboardButton("⬅️ Back to Menu",        callback_data="menu")],
    ])
    await reply_or_edit(update, text, kb)

async def show_bridge(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"🌉 *BRIDGE & SWAP*\n\n"
        f"Get MON on Monad Network:\n\n"
        f"⭐ *Stargate Finance*\n"
        f"stargate.finance/bridge\n\n"
        f"🔗 *LayerZero Bridge*\n"
        f"layerzero.network\n\n"
        f"🌐 *Across Protocol*\n"
        f"across.to\n\n"
        f"⚡ *Relay Bridge*\n"
        f"relay.link/bridge\n\n"
        f"💚 *NEAR Pay:*\n"
        f"• Ref Finance (app.ref.finance)\n"
        f"• Rainbow Bridge (rainbowbridge.app)\n\n"
        f"🔄 *Swap / Buy MON in DApp:*\n"
        f"Use the Swap button inside the DApp!\n\n"
        f"⛓️ Monad: Chain ID `{CHAIN_ID}` | RPC: `{CHAIN_RPC}`"
    )
    kb = InlineKeyboardMarkup([
        [InlineKeyboardButton("🔄 Swap on DApp",     url=SITE_URL)],
        [
            InlineKeyboardButton("⭐ Stargate",      url="https://stargate.finance/bridge"),
            InlineKeyboardButton("⚡ Relay",         url="https://relay.link/bridge"),
        ],
        [
            InlineKeyboardButton("🌐 Across",        url="https://across.to"),
            InlineKeyboardButton("💚 Rainbow",       url="https://rainbowbridge.app"),
        ],
        [InlineKeyboardButton("⬅️ Back to Menu",     callback_data="menu")],
    ])
    await reply_or_edit(update, text, kb)

async def show_contracts(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"🔗 *CONTRACT ADDRESSES*\n\n"
        f"⛽ *Gas System (Vault + Membership):*\n"
        f"`{GAS_SYSTEM}`\n\n"
        f"🎟 *Gas Badge NFT:*\n"
        f"`{GAS_BADGE_NFT}`\n\n"
        f"🎰 *Joker777 Slot Machine:*\n"
        f"`{JOKER777_SLOT}`\n\n"
        f"📈 *Mock Oracle (MON Price):*\n"
        f"`{MOCK_ORACLE}`\n\n"
        f"⛓️ Monad Network — Chain ID `{CHAIN_ID}`\n"
        f"🔍 Explorer: monadexplorer.io"
    )
    kb = InlineKeyboardMarkup([
        [
            InlineKeyboardButton("⛽ Gas System", url=exp(GAS_SYSTEM)),
            InlineKeyboardButton("🎟 NFT Badge",  url=exp(GAS_BADGE_NFT)),
        ],
        [
            InlineKeyboardButton("🎰 Joker777",   url=exp(JOKER777_SLOT)),
            InlineKeyboardButton("📈 Oracle",     url=exp(MOCK_ORACLE)),
        ],
        [InlineKeyboardButton("🌐 Open DApp",     url=SITE_URL)],
        [InlineKeyboardButton("⬅️ Back to Menu",  callback_data="menu")],
    ])
    await reply_or_edit(update, text, kb)

async def show_about(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"📖 *ABOUT THE CLUB*\n\n"
        f"Premium Web3 dApp built on Monad Network,\n"
        f"featuring a membership system, NFT Badge,\n"
        f"live price feed, and a vault-based gas\n"
        f"distribution mechanism.\n\n"
        f"🧩 *Smart Contracts:*\n"
        f"• *GasBadgeNFT.sol* — ERC721 with HIDE/REVEAL\n"
        f"• *GasSystem.sol* — Membership, vault, claims\n"
        f"• *MockOracle.sol* — Live MON/USD price feed\n"
        f"• *Joker777.sol* — Real on-chain slot machine\n\n"
        f"🌐 DApp: {SITE_URL}\n"
        f"📦 GitHub: github.com/00impera/Crypto-Bar-VIP-Club\n"
        f"🤖 Bot: {BOT_LINK}\n"
        f"⛓️ Chain: Monad (ID {CHAIN_ID})"
    )
    kb = InlineKeyboardMarkup([
        [InlineKeyboardButton("🌐 Open DApp",    url=SITE_URL)],
        [InlineKeyboardButton("📦 GitHub Repo", url="https://github.com/00impera/Crypto-Bar-VIP-Club")],
        [InlineKeyboardButton("⬅️ Back to Menu", callback_data="menu")],
    ])
    await reply_or_edit(update, text, kb)

async def show_nftbadge(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"🎟 *GAS BADGE NFT*\n\n"
        f"*Name:* CRIPTO GAS POMP TEAM\n"
        f"*Standard:* ERC-721\n"
        f"*Chain:* Monad (ID {CHAIN_ID})\n\n"
        f"🔒 *HIDDEN* — default state after mint\n"
        f"✨ *REVEALED* — unlocked after membership\n\n"
        f"Badge is minted automatically when you\n"
        f"purchase a Gas Pump membership.\n\n"
        f"📄 Contract:\n`{GAS_BADGE_NFT}`\n\n"
        f"👇 See badge images below:"
    )
    if update.callback_query:
        await update.callback_query.edit_message_text(
            text, parse_mode="Markdown",
            reply_markup=nft_keyboard(),
            disable_web_page_preview=True,
        )
    else:
        await update.message.reply_text(
            text, parse_mode="Markdown",
            reply_markup=nft_keyboard(),
            disable_web_page_preview=True,
        )

async def show_help(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    text = (
        f"*{LOGO}*\n{LINE}\n\n"
        f"❓ *HELP & COMMANDS*\n\n"
        f"/start — Main menu + logo\n"
        f"/browse — Browse token slots\n"
        f"/slot — Joker777 Slot Machine\n"
        f"/gaspump — Gas Pump membership\n"
        f"/nft — NFT Badge info + images\n"
        f"/vault — Vault deposit/withdraw\n"
        f"/oracle — MON price oracle\n"
        f"/bridge — Bridge & Swap to Monad\n"
        f"/contracts — All contract addresses\n"
        f"/about — About the club\n"
        f"/help — This message\n\n"
        f"🌐 {SITE_URL}\n"
        f"🤖 {BOT_LINK}"
    )
    await reply_or_edit(update, text, main_keyboard())

# ══════════════════════════════════════════════════════════════════
#  CALLBACK QUERY ROUTER
# ══════════════════════════════════════════════════════════════════

async def button(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q    = update.callback_query
    data = q.data
    await q.answer()

    if data == "menu":
        await q.edit_message_text(
            f"*{LOGO}*\n{LINE}\n\n"
            f"⛽ *CRIPTO GAS POMP VIP CLUB*\n\nChoose an option 👇",
            parse_mode="Markdown",
            reply_markup=main_keyboard(),
        )

    elif data == "browse" or data.startswith("browse_p"):
        page = int(data.split("browse_p")[1]) if data.startswith("browse_p") else 0
        await q.edit_message_text(
            f"*{LOGO}*\n{LINE}\n\n💎 *Token Slots* — tap any:",
            parse_mode="Markdown",
            reply_markup=token_list_keyboard(page),
        )

    elif data.startswith("page_"):
        page = int(data.split("page_")[1])
        await q.edit_message_text(
            f"*{LOGO}*\n{LINE}\n\n💎 *Token Slots* — tap any:",
            parse_mode="Markdown",
            reply_markup=token_list_keyboard(page),
        )

    elif data.startswith("token_"):
        tid  = int(data.split("token_")[1])
        sym  = next((s for t, s in COLLECTION if t == tid), "?")
        page = tid // 6
        countdown = format_countdown(tid)
        end_str   = sale_end_str(tid)
        text = (
            f"*{LOGO}*\n{LINE}\n\n"
            f"💎 *Token Slot #{tid} — {sym}*\n\n"
            f"Chain: Monad (ID {CHAIN_ID})\n"
            f"Used in: Joker777 Slot Machine reels\n"
            f"Status: Active on platform\n\n"
            f"━━━━━━━━━━━━━━━━━━━━\n"
            f"🔥 {countdown}\n"
            f"📅 Ends: {end_str}\n"
            f"━━━━━━━━━━━━━━━━━━━━\n\n"
            f"Tap *Open DApp* to interact on-chain!"
        )
        await q.edit_message_text(text, parse_mode="Markdown",
            reply_markup=token_detail_keyboard(tid, page))

    elif data == "slot":
        await show_slot(update, ctx)
    elif data == "gaspump":
        await show_gaspump(update, ctx)
    elif data == "vault":
        await show_vault(update, ctx)
    elif data == "oracle":
        await show_oracle(update, ctx)
    elif data == "bridge":
        await show_bridge(update, ctx)
    elif data == "contracts":
        await show_contracts(update, ctx)
    elif data == "about":
        await show_about(update, ctx)
    elif data == "nftbadge":
        await show_nftbadge(update, ctx)
    elif data == "help":
        await show_help(update, ctx)

    elif data == "nft_hidden":
        try:
            await q.message.reply_photo(
                photo=IMG_HIDDEN,
                caption=(
                    f"*{LOGO}*\n{LINE}\n\n"
                    f"🔒 *HIDDEN BADGE*\n\n"
                    f"The sealed state of the Gas Pump NFT Badge.\n\n"
                    f"Buy a membership on the DApp to reveal it!"
                ),
                parse_mode="Markdown",
                reply_markup=InlineKeyboardMarkup([
                    [InlineKeyboardButton("⛽ Buy Membership", url=SITE_URL)],
                    [InlineKeyboardButton("⬅️ Back",          callback_data="nftbadge")],
                ]),
            )
        except Exception as e:
            logger.error(f"Hidden badge image error: {e}")
            await q.answer("Image unavailable. Open DApp to view.", show_alert=True)

    elif data == "nft_revealed":
        try:
            await q.message.reply_photo(
                photo=IMG_REVEALED,
                caption=(
                    f"*{LOGO}*\n{LINE}\n\n"
                    f"✨ *REVEALED BADGE*\n\n"
                    f"The unlocked state of the Gas Pump NFT Badge.\n\n"
                    f"Minted automatically when you purchase a membership!"
                ),
                parse_mode="Markdown",
                reply_markup=InlineKeyboardMarkup([
                    [InlineKeyboardButton("⛽ Buy Membership",  url=SITE_URL)],
                    [InlineKeyboardButton("🔍 View Contract",  url=exp(GAS_BADGE_NFT))],
                    [InlineKeyboardButton("⬅️ Back",           callback_data="nftbadge")],
                ]),
            )
        except Exception as e:
            logger.error(f"Revealed badge image error: {e}")
            await q.answer("Image unavailable. Open DApp to view.", show_alert=True)

    elif data == "howto":
        await q.edit_message_text(
            f"*{LOGO}*\n{LINE}\n\n"
            f"💰 *HOW TO BUY / USE*\n\n"
            f"1. Install MetaMask or any EVM wallet\n"
            f"2. Add Monad network:\n"
            f"   Chain ID: `{CHAIN_ID}`\n"
            f"   RPC: `{CHAIN_RPC}`\n"
            f"   Symbol: `{NATIVE_TOKEN}`\n\n"
            f"3. Get MON (Bridge or Swap in DApp)\n"
            f"4. Open: {SITE_URL}\n"
            f"5. Connect wallet\n"
            f"6. Choose action:\n"
            f"   🎰 Play Joker777 Slot\n"
            f"   ⛽ Buy Gas Membership (~$50 USD)\n"
            f"   💰 Deposit / Withdraw Vault\n"
            f"   🎟 Reveal NFT Badge\n"
            f"   ❤️ Donate 0.01 MON\n\n"
            f"7. Approve tx and enjoy! ✨",
            parse_mode="Markdown",
            reply_markup=InlineKeyboardMarkup([
                [InlineKeyboardButton("🌐 Open DApp",       url=SITE_URL)],
                [InlineKeyboardButton("🌉 Bridge Options",  callback_data="bridge")],
                [InlineKeyboardButton("⬅️ Back to Menu",    callback_data="menu")],
            ]),
            disable_web_page_preview=True,
        )

    elif data == "pianobar":
        await q.edit_message_text(
            f"*{LOGO}*\n{LINE}\n\n"
            f"🎹 *PIANO BAR* 🍺\n\n"
            f"The Cripto Gas Pomp Bar is always open!\n\n"
            f"🍺 Grab a virtual drink and enjoy the vibe\n"
            f"🎹 Hit *Play Piano* inside the DApp\n"
            f"🎰 Spin Joker777 while you're at it\n"
            f"⛽ Top up your gas and stay a while\n\n"
            f"The bar never closes on Monad. 🌙",
            parse_mode="Markdown",
            reply_markup=InlineKeyboardMarkup([
                [InlineKeyboardButton("🍺 Enter the Bar",  url=SITE_URL)],
                [InlineKeyboardButton("🎰 Spin Joker777", callback_data="slot")],
                [InlineKeyboardButton("⬅️ Back to Menu",  callback_data="menu")],
            ]),
            disable_web_page_preview=True,
        )

# ══════════════════════════════════════════════════════════════════
#  FALLBACK
# ══════════════════════════════════════════════════════════════════

async def unknown(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(
        f"⛽ Use /start to open the menu!\n{BOT_LINK}",
        reply_markup=main_keyboard(),
    )

# ══════════════════════════════════════════════════════════════════
#  POST INIT — register bot commands
# ══════════════════════════════════════════════════════════════════

async def post_init(app: Application):
    await app.bot.set_my_commands([
        BotCommand("start",     "Main menu + logo"),
        BotCommand("browse",    "Browse token slots"),
        BotCommand("slot",      "Joker777 Slot Machine"),
        BotCommand("gaspump",   "Gas Pump membership"),
        BotCommand("nft",       "NFT Badge info + images"),
        BotCommand("vault",     "Vault deposit/withdraw"),
        BotCommand("oracle",    "MON price oracle"),
        BotCommand("bridge",    "Bridge & Swap to Monad"),
        BotCommand("contracts", "All contract addresses"),
        BotCommand("about",     "About the club"),
        BotCommand("help",      "Help & all commands"),
    ])
    logger.info(f"Bot commands set for {BOT_USERNAME}")

# ══════════════════════════════════════════════════════════════════
#  HEALTH SERVER (keeps Render free tier alive)
# ══════════════════════════════════════════════════════════════════

class _Health(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"OK - CRIPTO GAS POMP BOT ALIVE")
    def log_message(self, *a):
        pass

def start_health_server():
    port   = int(os.environ.get("PORT", 3000))
    server = HTTPServer(("0.0.0.0", port), _Health)
    t      = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    logger.info(f"Health server on port {port}")

# ══════════════════════════════════════════════════════════════════
#  MAIN
# ══════════════════════════════════════════════════════════════════

def main():
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)

    app = Application.builder().token(BOT_TOKEN).post_init(post_init).build()

    app.add_handler(CommandHandler("start",     start))
    app.add_handler(CommandHandler("browse",    browse_cmd))
    app.add_handler(CommandHandler("slot",      show_slot))
    app.add_handler(CommandHandler("gaspump",   show_gaspump))
    app.add_handler(CommandHandler("nft",       show_nftbadge))
    app.add_handler(CommandHandler("vault",     show_vault))
    app.add_handler(CommandHandler("oracle",    show_oracle))
    app.add_handler(CommandHandler("bridge",    show_bridge))
    app.add_handler(CommandHandler("contracts", show_contracts))
    app.add_handler(CommandHandler("about",     show_about))
    app.add_handler(CommandHandler("help",      show_help))
    app.add_handler(CallbackQueryHandler(button))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, unknown))

    start_health_server()
    logger.info("CRIPTO GAS POMP BOT starting...")
    app.run_polling(allowed_updates=Update.ALL_TYPES, stop_signals=None)

if __name__ == "__main__":
    main()
