# Sculta Local MCP Integration Report

## 1. Summary

Antigravity has been configured to connect directly to the locally compiled native `sculta-mcp` release binary over stdio JSON-RPC 2.0, replacing the previous `npx` (`sculta-3d`) configuration. All four MCP tools (`eval`, `inspect`, `tx`, `export`) and all six functional verification scenarios passed against the compiled executable using temporary outputs only.

---

## 2. Crate & Build Details

- **Repository:** `D:\ANANDARA_ENGINE\sculta`
- **Crate:** `sculta-mcp` (`v0.4.6`, `crates/sculta-mcp/Cargo.toml`)
- **Executable Entry Point:** `[[bin]] name = "sculta-mcp"`, `path = "crates/sculta-mcp/src/main.rs"`
- **Workspace Build Profile:** `[profile.release]` (`opt-level = 3`, `lto = "thin"`, `codegen-units = 1`, `strip = "symbols"`)
- **Build Command:**
  ```powershell
  Set-Location D:\ANANDARA_ENGINE\sculta
  cargo build --release --bin sculta-mcp
  ```
- **Compiled Executable:** `D:\ANANDARA_ENGINE\sculta\target\release\sculta-mcp.exe` (`4,685,824` bytes)

---

## 3. MCP Tool Definitions & Input Schemas

Inspected in `crates/sculta-mcp/src/main.rs` (`tools_schema()`):

| Tool | Purpose | Required Args | Optional Args |
|---|---|---|---|
| `eval` | Execute transactional Sculta-Pipe code (`strict: true` default auto-rolls back; auto-lints; `out[]` exports + inline PNG) | `code` (string) | `strict` (boolean), `out` (string[]), `part` (string), `scene` (boolean), `size` (integer), `view` (`quad\|front\|back\|right\|left\|top\|iso`) |
| `inspect` | Scene invariants, single-part CAD features, full lint/contacts, or progressive topic spec | — | `topic` (`deform\|curves\|uv\|normals\|remesh\|scene`), `part` (string), `lint` (boolean) |
| `tx` | Copy-on-write snapshot control | `action` (`checkpoint\|rollback\|undo\|reset`) | `tag` (string) |
| `export` | Export `.glb`, `.step`, `.3mf`, `.stl`, `.obj`, `.svg`, `.blend`, or `.png` | — (`path` or `paths` required at runtime) | `path` (string), `paths` (string[]), `part` (string), `scene` (boolean), `size` (integer), `view` (string) |

---

## 4. Antigravity MCP Configuration

- **Active Config File:** `C:\Users\SAMEER\.gemini\antigravity\mcp_config.json`
  - *(Note: `C:\Users\SAMEER\.gemini\config\mcp_config.json` also exists as an empty `{"mcpServers": {}}` global config per `agy-customizations` docs, while the active Antigravity app data directory `C:\Users\SAMEER\.gemini\antigravity\mcp_config.json` held the existing `sculta` entry.)*
- **Updated `sculta` Entry (Stdio Transport):**
  ```json
  "sculta": {
    "command": "D:\\ANANDARA_ENGINE\\sculta\\target\\release\\sculta-mcp.exe",
    "args": []
  }
  ```
- **NPM/NPX Usage:** Removed `npx -y -p sculta-3d sculta-mcp`; no npm/npx packages are used for Sculta.
- **Reload Requirement:** Antigravity's MCP server list must be reloaded (via **Additional Options (...) > MCP Servers** or by restarting Antigravity / starting a new session) for the active IDE session to spawn the updated local binary.

---

## 5. Tool Availability & Functional Verification

All checks were executed directly against `D:\ANANDARA_ENGINE\sculta\target\release\sculta-mcp.exe` over persistent stdio JSON-RPC 2.0 using a temporary directory (`tempfile.TemporaryDirectory`) that was automatically cleaned up after the run.

| Test Case | Result | Observed Output / Details |
|---|---|---|
| `initialize` | **PASS** | `protocolVersion: "2024-11-05"`, `serverInfo: { "name": "sculta-mcp", "version": "0.4.6" }` |
| `tools/list` | **PASS** | Returned all 4 tools: `eval`, `inspect`, `tx`, `export` |
| 1. Create simple 3D cube | **PASS** | `eval`: `units("mm")\ncube = box(20, 20, 20)` -> `OK [0.70ms] parts=1 unit=mm`, `V=8 F=6 WT=ok NM=0 B=0 g=0 vol=8000.000` |
| 2. Inspect dimensions & invariants | **PASS** | `inspect` (scene & `part: "cube"`): `size=[20.000,20.000,20.000]`, `bbox=[-10.00,-10.00,-10.00]..[10.00,10.00,10.00]`, `WT=ok NM=0 B=0`, `sym=XYZ`, `planes(6)` |
| 3. Create second geometric object | **PASS** | `eval`: `pillar = cyl(5, 30, z0=10)` -> `OK [0.39ms] parts=2 unit=mm`, `V=64 F=34 WT=ok NM=0 B=0 g=0 vol=2341.084` |
| 4. Export both objects into one GLB scene | **PASS** | `export` (`scene: true`): `OK exported multi-node scene ... (6292 bytes, parts=2)`, verified `b'glTF'` magic header |
| 5. Transaction rollback (`tx`) | **PASS** | Saved `checkpoint` (`two_parts`, `rev=r2`), added `temp_sphere` (`parts=3`, `rev=r3`), called `rollback` (`two_parts`) -> restored `parts=2` (`cube`, `pillar`) |
| 6. Non-manifold rejection (`strict: true`) | **PASS** | Loaded `tests\e2e\fixtures\non_manifold.stl` with `strict: true` -> `isError: True`, `ERR: line 1: invariant violation on 'bad': non-manifold result (WT=false, CW=false, NM=1, NMV=0, B=2, NaN=0) ... (auto-rolled back)`. Subsequent `inspect` confirmed scene remained intact at `parts=2`. |

---

## 6. Errors & Notes

- **Errors encountered:** None during build, configuration, or stdio JSON-RPC verification.
- **Repository state:** No files inside `D:\ANANDARA_ENGINE\sculta` were modified.
