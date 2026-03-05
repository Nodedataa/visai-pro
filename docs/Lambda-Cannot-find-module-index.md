# Set handler for visai-inspect Lambda

The **visai-inspect** Lambda must have a **Handler** set so the runtime knows which file and function to run. If the handler is missing or wrong, you get "Cannot find module 'index'" or the Lambda does nothing.

---

## Where to set the Handler

1. Open **AWS Console** → **Lambda** → open the **visai-inspect** function.
2. Open the **Code** tab (you should see your code or a placeholder).
3. Scroll down: under the code area you’ll see **Runtime settings** (Runtime, Handler, etc.).
   - If you see **Runtime** and **Handler** with an **Edit** link, click **Edit**.
   - Or go to **Configuration** tab → **General configuration** → **Edit** (same **Runtime settings** dialog).
4. In **Runtime settings**:
   - **Runtime:** e.g. **Node.js 20.x** (or Node.js 22.x).
   - **Handler:** set to exactly:
     ```text
     dist/index.handler
     ```
   - Leave other fields as-is, then click **Save**.

If the Handler field was empty, enter `dist/index.handler`. The deployment package has `dist/index.js`; the runtime will load that file and call the exported `handler` function.

---

## If you see "Cannot find module 'index'"

That means the handler was set to `index.handler` (no `dist/`). Change it to **`dist/index.handler`** as above.

---

## Summary

| Wrong handler   | Correct handler     |
|-----------------|---------------------|
| `index.handler` | `dist/index.handler` |

After changing the handler, invoke the Lambda again; the "Cannot find module 'index'" error should stop.
