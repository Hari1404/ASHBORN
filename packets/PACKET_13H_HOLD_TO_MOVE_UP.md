# PACKET 13H: HOLD TO MOVE UP

Paste this one line into the agent: Execute packets/PACKET_13H_HOLD_TO_MOVE_UP.md exactly as written. Do not decide anything.

## RULES
Edit only the four files below. Make no new file, run no SQL, do not touch .env or DECISIONS_DAY_SCORE.md, do not press anything on #floors. Copy texts exactly. A FIND text must be found EXACTLY once. If anything differs from what is written here: STOP and report the raw output.

## STEP 0
`git branch --show-current`, `git log --oneline -1`, `git status --short`. Expected: `learn-12B2`, commit `271a0af`, and only `??` lines (also allowed: ` M DECISIONS_DAY_SCORE.md`).

## STEP 1: the edits, in order
### EDIT src/components/FloorsScreen.tsx 1
FIND:
BEGIN TEXT

export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
END TEXT
REPLACE WITH:
BEGIN TEXT

// HOLD TO MOVE UP (Packet 13H). floor: the floor that waits for Move Up, else null. A short press does nothing.
const HOLD_MS = 900

function MoveUp({ floor, colour, busy, onMove }: { floor: number | null; colour: CSSProperties; busy: boolean; onMove: (from: number) => Promise<{ kind: string } | null> }) {
  const [holding, setHolding] = useState(false)
  const [moving, setMoving] = useState(false)
  const [moved, setMoved] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const release = () => {
    clearTimeout(timer.current)
    setHolding(false)
  }
  const move = async () => {
    release()
    if (floor === null) return
    setMoving(true)
    const answer = await onMove(floor)
    setMoving(false)
    if (answer?.kind === "done") setMoved(floor + 1)
  }
  const hold = () => {
    release()
    setHolding(true)
    timer.current = setTimeout(() => void move(), HOLD_MS)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (moved === null) return
    const gone = setTimeout(() => setMoved(null), 4000)
    return () => clearTimeout(gone)
  }, [moved])
  return (
    <>
      {floor !== null ? (
        <div className="ab-floors-up" style={colour}>
          <button
            type="button"
            className="ab-floors-upbtn"
            data-holding={holding ? "on" : undefined}
            disabled={busy}
            onPointerDown={(e) => {
              if (e.button === 0) hold()
            }}
            onPointerUp={release}
            onPointerLeave={release}
            onPointerCancel={release}
            onBlur={release}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return
              e.preventDefault()
              if (!e.repeat) hold()
            }}
            onKeyUp={(e) => {
              e.preventDefault()
              release()
            }}
            // a click with no pointer and no key is a screen reader's press
            onClick={(e) => {
              if (e.detail === 0) void move()
            }}
          >
            <span>{moving ? "MOVING UP" : "HOLD TO MOVE UP"}</span>
          </button>
          <p className="ab-floors-upline">TODAY IS DAY 1 OF FLOOR {floor + 1}</p>
        </div>
      ) : null}
      <p className="ab-floors-toast" role="status">
        {moved !== null ? "MOVED UP TO FLOOR " + String(moved) : ""}
      </p>
    </>
  )
}

export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
END TEXT

### EDIT src/components/FloorsScreen.tsx 2
FIND:
BEGIN TEXT
            </div>
            {skip.show ? (
END TEXT
REPLACE WITH:
BEGIN TEXT
            </div>
            <MoveUp floor={tower.rows.find((r) => r.waiting)?.floor ?? null} colour={colourOf(head.colour)} busy={floors.busy} onMove={floors.moveUp} />
            {skip.show ? (
END TEXT

### EDIT src/floors.css 1
FIND:
BEGIN TEXT

/* Words that only a screen reader hears. */
END TEXT
REPLACE WITH:
BEGIN TEXT

/* HOLD TO MOVE UP (Packet 13H). The fill grows while the button is held. */
.ab-floors-up {
  padding: 0 0 18px;
}

.ab-floors-upbtn {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: 56px;
  border: 1px solid var(--ab-floors-c);
  border-radius: 12px;
  background: none;
  color: #f2f2f2;
  font: 600 12px "Geist Mono Variable", ui-monospace, monospace;
  letter-spacing: 0.14em;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: manipulation;
}

.ab-floors-upbtn::before {
  content: "";
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--ab-floors-c) 40%, transparent);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.15s;
}

.ab-floors-upbtn[data-holding="on"]::before {
  transform: scaleX(1);
  transition: transform 0.9s linear;
}

.ab-floors-upbtn span {
  position: relative;
}

.ab-floors-upbtn:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}

.ab-floors-upline,
.ab-floors-toast {
  margin: 10px 0 0;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: var(--ab-floors-ink2);
}

.ab-floors-toast:empty {
  margin: 0;
}

/* Words that only a screen reader hears. */
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 1
FIND:
BEGIN TEXT
    expect(skipButton().disabled).toBe(true)
  })
})

END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(skipButton().disabled).toBe(true)
  })

  // Packet 13H
  async function hold(ms: number): Promise<void> {
    await startedAt(DAY0)
    score(14, 100)
    goTo("2026-03-15")
    await mount()
    const button = document.querySelector(".ab-floors-upbtn")!
    await act(async () => {
      button.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 }))
      await vi.advanceTimersByTimeAsync(ms)
      button.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }))
      await vi.advanceTimersByTimeAsync(1000)
    })
  }

  it("does not move up on a short press", async () => {
    await hold(500)
    expect(all(".ab-floors-upbtn")).toHaveLength(1)
    expect(text(".ab-floors-upline")).toBe("TODAY IS DAY 1 OF FLOOR 2")
  })

  it("moves up after a full hold and says so", async () => {
    await hold(1000)
    expect(all(".ab-floors-upbtn")).toHaveLength(0)
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
  })
})

END TEXT

### EDIT PROGRESS.md 1
FIND:
BEGIN TEXT
## Next
- Packet 13H (HOLD TO MOVE UP), then 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md. The first real call of floors_load, floors_apply and floors_start by a signed-in person happens when the owner opens #floors and presses START FLOORS.
- Owner runs supabase/floors_schema.sql and then supabase/floors_verify.sql in the Supabase SQL Editor (Packet 13B). In all 22 rows of the second, result and expect must be the same.
END TEXT
REPLACE WITH:
BEGIN TEXT
## Next
- Packet 13H: HOLD TO MOVE UP (src/components/FloorsScreen.tsx, src/floors.css, one test file). No number roll, shake or car ride yet.
- Then 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md. The first real call of floors_load, floors_apply and floors_start by a signed-in person happens when the owner opens #floors and presses START FLOORS.
- Owner runs supabase/floors_schema.sql and then supabase/floors_verify.sql in the Supabase SQL Editor (Packet 13B). In all 22 rows of the second, result and expect must be the same.
END TEXT

## STEP 3: fingerprints
```
foreach ($f in @("src/components/FloorsScreen.tsx","src/floors.css","src/components/FloorsScreen.test.tsx","PROGRESS.md")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
Expected:
```
src/components/FloorsScreen.tsx 125b7ed507482f753a7ecc23a61e53d06dc7a2c53cfb26e7ae76e40a5e78137f
src/floors.css 0f4bbac708a3bc2be565b591ff23b068f010cc0d57bedceb673c5d45a57e5159
src/components/FloorsScreen.test.tsx aab218e1a862c845eaa1b121058f903befb3a79ad18f23778d6845106dc9811c
PROGRESS.md d331e2b6a38781de40211e5542168346f90602da22a135b45e942b13e1e8ca3d
```

## STEP 4: checks, commit, push
1. `node scripts/check-tags.mjs`: `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1044 anchors, 520 classes, 145 css variables, 2 label links`
2. `npx tsc -b`: no output. `npm test`: 97 files, 4136 tests passed. `npm run build`: passes.
3. `git ls-files | Select-String "\.env"`: nothing, or only .env.example.
4. `git add src/components/FloorsScreen.tsx src/floors.css src/components/FloorsScreen.test.tsx PROGRESS.md packets/PACKET_13H_HOLD_TO_MOVE_UP.md`
5. `git commit -m "13H: HOLD TO MOVE UP"` then `git push`.

## WHEN DONE
Report `DONE 13H`, the two check-tags lines, the test lines and `git log --oneline -1`.

## PART 2: OWNER
The button shows only when every day of your floor is a hit or a skip. When it does: a short tap must do nothing; holding about a second moves you up. **Move Up cannot be undone.** Check on the phone that holding does not select text or open a menu.
