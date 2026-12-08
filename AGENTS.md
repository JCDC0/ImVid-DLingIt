# AGENTS.md

Read docs/agents/ARCHITECTURE.md.

- Install host: `python host/install.py`
- Run: Load unpacked `extension/` in brave://extensions
- Test: `python -m unittest discover tests` and `node --test tests/detect.test.mjs`
- Check: `node --check extension/sidepanel.js`
