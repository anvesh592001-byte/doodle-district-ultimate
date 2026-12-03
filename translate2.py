#!/usr/bin/env python3
"""Second pass: fix remaining Chinese and broken half-translated fragments."""
import os, re

REPL = [
    # ---- level.js map names ----
    ("涂鸦街区", "Doodle District"),
    ("拆迁工地", "Demolition Site"),
    ("造纸厂", "Paper Mill"),
    ("涂鸦墨西哥", "Doodle Mexico"),
    ("阳光烘烤s广场 · Pinata、塔可和马里亚奇乐队", "Sun-baked plaza · piñatas, tacos and mariachi"),

    # ---- player.js ----
    ("'block成功'", "'Blocked'"),
    ("'掉出纸面', '在起点redrawn'", "'Fell off the page', 'Respawned at the start'"),
    ("'喘不过气 · Recover stamina on landing'", "'Out of breath · land to recover stamina'"),
    ("'抓钩需要缓口气'", "'Grappling needs a breather'"),
    ("'拽翻'", "'Yanked'"),

    # ---- net.js ----
    ("'寻找开放sLobby…'", "'Searching for open lobbies…'"),
    ("onStatus(`found ${offers.length} 个…`)", "onStatus(`found ${offers.length} lobbies…`)"),

    # ---- hud.js ----
    (">拔刀Ready<", ">Draw Ready<"),
    (">次 <b id=\"wave\">1</b><", "><b id=\"wave\">1</b> <"),
    ("> enemiesto eliminate<", "> enemies to eliminate<"),
    ("' 换弹…'", "' Reloading…'"),
    ("focus: 'Press both sticks（or X）'", "focus: 'Press both sticks (or X)'"),
    ("next: '滚轮'", "next: 'Mouse wheel'"),
    ("<div><b>LMB</b> 开火 / 挥砍 &nbsp; <b>RMB</b> 开镜Aim / block</div>", "<div><b>LMB</b> Fire / Slash &nbsp; <b>RMB</b> Aim / Block</div>"),
    ("<div><b>Space</b> Jump（在墙上again按 =  to wall-jump)</div>", "<div><b>Space</b> Jump (press again on a wall to wall-jump)</div>"),
    ("<div>空again按 <b>Space</b> = 二段跳</div>", "<div>Press <b>Space</b> again in mid-air = Double Jump</div>"),
    ("<div><b>C / Ctrl</b> Ground slide · 空dash</div>", "<div><b>C / Ctrl</b> Ground slide · Air dash</div>"),
    ("<div><b>Q / E</b> 抓钩：点按摆荡，长按收绳，Jump起飞</div>", "<div><b>Q / E</b> Grapple: tap to swing, hold to reel, press Jump to launch</div>"),
    ("<div><b>F</b> Katana快速挥砍 &nbsp; <b>R</b> 换弹 &nbsp; <b>M</b> Music</div>", "<div><b>F</b> Katana quick slash &nbsp; <b>R</b> Reload &nbsp; <b>M</b> Music</div>"),
    ("<div><b>G</b> Grenade · 按住可扔得更远</div>", "<div><b>G</b> Grenade · hold to throw farther</div>"),
    ("<div><b>Tab</b> Scoreboard（联机） &nbsp; <b>Esc</b> Paused</div>", "<div><b>Tab</b> Scoreboard (online) &nbsp; <b>Esc</b> Pause</div>"),
    ("<div><b>Press both sticks</b> energyfull后施展dash斩</div>", "<div><b>Press both sticks</b> dash slash when energy is full</div>"),
    ("<div><b>1-4 / 滚轮</b> Rifle · Shotgun · Sniper · Katana</div>", "<div><b>1-4 / Wheel</b> Rifle · Shotgun · Sniper · Katana</div>"),
    ("<div class=\"colhead\">PS5 手柄</div>", "<div class=\"colhead\">PS5 Controller</div>"),
    ("<div><b>R2</b> 开火 / 挥砍 &nbsp; <b>L2</b> Aim / block</div>", "<div><b>R2</b> Fire / Slash &nbsp; <b>L2</b> Aim / Block</div>"),
    ("<div><b>✕</b> Jump &nbsp; <b>○</b> 滑铲 · 空dash</div>", "<div><b>✕</b> Jump &nbsp; <b>○</b> Slide · Air dash</div>"),
    ("<div><b>L1</b> 抓钩（长按收绳，✕ 起飞）</div>", "<div><b>L1</b> Grapple (hold to reel, ✕ to launch)</div>"),
    ("<div><b>L2 + R2</b> Katanaenergyfull后施展dash斩</div>", "<div><b>L2 + R2</b> Katana dash slash when energy is full</div>"),
    ("<div><b>R1</b> Katana快速挥砍，随后自动切回枪械</div>", "<div><b>R1</b> Katana quick slash, then auto-switch back to gun</div>"),
    ("<div><b>□</b> 换弹 &nbsp; <b>△</b> Next Weapon</div>", "<div><b>□</b> Reload &nbsp; <b>△</b> Next Weapon</div>"),
    ("<div><b>R3 / D-pad Up</b> Grenade · 按住可扔得更远</div>", "<div><b>R3 / D-pad Up</b> Grenade · hold to throw farther</div>"),
    ("<div><b>Create</b> Scoreboard（联机） &nbsp; <b>Options</b> Paused</div>", "<div><b>Create</b> Scoreboard (online) &nbsp; <b>Options</b> Pause</div>"),

    # ---- main.js ----
    ("'涂鸦' + Math.floor(Math.random() * 90 + 10)", "'Doodle' + Math.floor(Math.random() * 90 + 10)"),
    ("'空击 killsScore更高 · 尽量别落地'", "'Air kills score more · try not to land'"),
    ("'下一还有 '", "'Next wave in '"),
    ("'Wave ' + game.wave + ' 清除'", "'Wave ' + game.wave + ' Cleared'"),
    ("label += ' · 空击 kills'", "label += ' · Air Kill'"),
    ("hud.tip('被挡下 · to dash没能命'", "hud.tip('Blocked · dash missed'"),
    ("(winner.name || 'someone') + '  wins'", "(winner.name || 'Someone') + ' wins'"),
    ("'You赢'", "'You Win'"),
    ("'hostLeave'", "'Host left'"),
    ("'现在由You担任host'", "'You are now the host'"),
    ("'cannot接管Lobby'", "'Cannot take over the lobby'"),
    ("'hostLeave，match丢失'", "'Host left, match lost'"),
    ("'Yousrope被cut'", "'Your rope was cut'"),
    ("'Fell off the page · 击 kills -1'", "'Fell off the page · -1 kill'"),
    ("'动一动吧，否则会Kicked for being idle'", "'Move around or you will be kicked for idling'"),
    ("'Lobby关闭：全员idle'", "'Lobby closed: everyone idle'"),
    ("'被kicked'", "'Kicked'"),
    ("'No开放sLobby · 为Youopen onePublicLobby…'", "'No open lobbies · creating a public lobby for you…'"),
    ("'出点问题'", "'Something went wrong'"),
    ("'cannot加载联机库 · please检查networkandRefresh页面'", "'Cannot load networking · please check network and refresh'"),
    ("'cannotConnectmatchserver · please检查Yousnetwork'", "'Cannot reach match server · please check your network'"),
    ("'not found该CodeforsLobby · 和朋友checkCode'", "'No lobby for that code · check the code with your friend'"),
    ("'foundLobby但cannotConnect · You们可能someoneis onblockingdirect connectionsnetwork'", "'Lobby found but cannot connect · someone may be on a network blocking direct connections'"),
    ("'该LobbyFull · tryotherCode'", "'This lobby is full · try another code'"),
    ("'please先LeaveYoucurrentsLobby'", "'Please leave your current lobby first'"),
    ("Free-for-All · 最多 10 名player", "Free-for-All · Up to 10 players"),
    ("`Defeat ${m.target} 人`", "`Defeat ${m.target} enemies`"),
    ("完成mission获取 stars级rating", "Complete missions to earn star ratings"),
    ("Free-for-All · First to ${FFA_TARGET}  kills · 最多 10 名player", "Free-for-All · First to ${FFA_TARGET} kills · Up to 10 players"),
    ("重新Join ", "Rejoin "),
    ("${n}/${net.maxPlayers} 名player", "${n}/${net.maxPlayers} players"),
    ("'该Lobby为Public：任何人都可通过Quick MatchorenterCodeJoin'", "'This lobby is Public: anyone can join via Quick Match or enter code'"),
    ("'PrivateLobby：friend在「Online → Join」enter此Code'", "'Private Lobby: friends enter this Code in Online → Join'"),
    ("'开局后仍可途Join'", "'Can still join after the match starts'"),
    ("'click「Refresh」查找开放sLobby'", "'Click \"Refresh\" to find open lobbies'"),
    ("'pleaseenterfriend给YousLobbyCode'", "'Please enter the lobby code your friend gave you'"),
    ("<h1>菜单</h1>", "<h1>Menu</h1>"),
    ("<b>${game.kills}</b> 次击 kills", "<b>${game.kills}</b> kills"),
    ("· 击 kills <b>", "· Kills <b>"),
    ("Campaign stars数：", "Campaign Stars: "),
    ("'YouJoin一场进行s对战'", "'You joined an ongoing match'"),
    ("Math.round(FFA_TIME / 60) + ' pts钟'", "Math.round(FFA_TIME / 60) + ' min'"),
    ("to 查看Scoreboard", "to view Scoreboard"),
    ("按 ${hud.key('confirm')} · anykeyorclick torespawn", "press ${hud.key('confirm')} · any key or click to respawn"),
    ("'抓钩'", "'Grapple'"),

    # ---- enemies.js ----
    ("name: '狙击怪'", "name: 'Sniper'"),
    ("name: '橡皮擦魔王'", "name: 'Eraser Demon'"),
    ("'护盾击碎'", "'Shield Shattered'"),

    # ---- weapons.js ----
    ("hint: '泵动 · Devastating up close'", "hint: 'Pump action · Devastating up close'"),
    ("hint: '栓动狙击 · 一枪一个擦除'", "hint: 'Bolt-action · One-shot elimination'"),
    ("hint: '手炮 · Headshot即擦除'", "hint: 'Hand cannon · Headshot eliminates'"),
    ("hint: 'High fire rate · 近战泼水'", "hint: 'High fire rate · Close-range spray'"),
    ("name: '火箭筒'", "name: 'Rocket Launcher'"),
    ("name: '榴弹Fire器'", "name: 'Grenade Launcher'"),
    ("hint: '抛物 · 投掷爆炸弹'", "hint: 'Arc · Throws explosives'"),
    ("name: '弩'", "name: 'Crossbow'"),
    ("hint: '栓动 · Headshot一击擦除'", "hint: 'Bolt-action · One-shot headshot'"),
    ("this.hint = '挥砍 · 按住Aimblockandbounce子弹'", "this.hint = 'Slash · hold to Aim, block and bounce bullets'"),

    # ---- campaign.ts ----
    ("blurb: '清扫街区里senemies，熟悉Rifle'", "blurb: 'Clear the district, learn the Rifle'"),
    ("tip: 'Rifle点射Headshot伤害最高'", "tip: 'Rifle headshots do the most damage'"),
    ("blurb: '在屋顶上用Shotgun守住'", "blurb: 'Hold the rooftops with the Shotgun'"),
    ("tip: 'Shotgun贴脸一发入魂'", "tip: 'Shotgun is devastating up close'"),
    ("name: '悬空猎 kills'", "name: 'Sky Hunt'"),
    ("tip: '别落地，空击 killsScore更高'", "tip: 'Do not land — air kills score more'"),
    ("blurb: '在长视野用Sniper对枪'", "blurb: 'Duel across long sightlines with the Sniper'"),
    ("tip: 'SniperHeadshot一枪一个'", "tip: 'Sniper headshots one-shot enemies'"),
    ("tip: '吊桥狭窄，Grenade和爆炸很好用'", "tip: 'The bridge is narrow — grenades and blasts work well'"),
    ("tip: '纸卷是大块可钩Objective'", "tip: 'The paper roll is a big grapple target'"),
    ("blurb: '击败造纸厂sDoodle Demon'", "blurb: 'Defeat the Doodle Demon of the Paper Mill'"),
    ("tip: 'StayedMovement，别被魔王s弹幕压住'", "tip: 'Keep moving, do not get pinned by the boss barrage'"),
    ("name: '纸业魔王'", "name: 'Paper Mill Lord'"),
]

def fix(path):
    with open(path, encoding='utf-8') as f:
        txt = f.read()
    orig = txt
    for cn, en in REPL:
        txt = txt.replace(cn, en)
    if txt != orig:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(txt)
        return True
    return False

targets = []
for root, dirs, fs in os.walk('src'):
    for f in fs:
        if f.endswith(('.js', '.ts', '.html', '.css')):
            targets.append(os.path.join(root, f))
for t in ['index.html', 'style.css']:
    if os.path.exists(t):
        targets.append(t)

changed = [fp for fp in targets if fix(fp)]
print(f"Fixed {len(changed)} files")

# Check remaining
remaining = []
for fp in targets:
    with open(fp, encoding='utf-8') as f:
        txt = f.read()
    for m in re.finditer(r'[一-鿿]', txt):
        line = txt[:m.start()].count('\n') + 1
        remaining.append((fp, line))
if remaining:
    print(f"Remaining Chinese: {len(remaining)}")
    for fp, line in remaining:
        print(f"  {fp}:{line}")
else:
    print("No Chinese characters remaining.")
