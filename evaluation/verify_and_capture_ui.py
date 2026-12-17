import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("STUDYFLOW_URL", "https://studyflow-thesis.vercel.app").rstrip("/")
OUT_DIR = Path(r"C:\Users\PASKALINA\.gemini\antigravity\scratch\studyflow-thesis\thesis\figures")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def run():
    console_errors = []
    page_errors = []
    failed_requests = []

    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(headless=True, channel="chrome")
        except Exception:
            browser = p.chromium.launch(headless=True, channel="msedge")
        context = browser.new_context(viewport={"width": 1366, "height": 860}, device_scale_factor=2)
        page = context.new_page()

        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.on(
            "response",
            lambda res: failed_requests.append(f"{res.status} {res.url}")
            if res.status >= 400 and "/api/" in res.url
            else None,
        )

        # 1. Minimal Centered Login Page
        page.goto(f"{BASE_URL}/login", wait_until="networkidle")
        page.wait_for_selector("h1", timeout=15000)
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT_DIR / "ui_01_login.png"))
        print("[UI] Captured ui_01_login.png")

        # Sign in as Demo Student
        page.get_by_role("button", name="Student Demo").click()
        page.locator("form button[type='submit']").click()
        page.wait_for_url(f"{BASE_URL}/", timeout=20000)
        page.wait_for_selector("text=My Subjects", timeout=15000)
        page.wait_for_timeout(600)
        page.screenshot(path=str(OUT_DIR / "ui_02_dashboard.png"))
        print("[UI] Captured ui_02_dashboard.png")

        # 2. All Progress & Weak-Topic Analytics (before taking an extra quiz)
        page.get_by_role("link", name="All Progress").click()
        page.wait_for_selector("text=All Progress", timeout=15000)
        page.wait_for_timeout(600)
        page.screenshot(path=str(OUT_DIR / "ui_07_progress_analytics.png"))
        print("[UI] Captured ui_07_progress_analytics.png")

        # 3. Study Together / Peer Challenges
        page.get_by_role("link", name="Study Together").click()
        page.wait_for_selector("text=Study Together", timeout=15000)
        page.wait_for_timeout(600)
        page.screenshot(path=str(OUT_DIR / "ui_08_peer_challenges.png"))
        print("[UI] Captured ui_08_peer_challenges.png")

        # 4. Operating Systems Subject -> Study Plan Tab with Step 1 Expanded (Simple Guide & Key Points)
        page.locator("aside nav a", has_text="Operating Systems Architecture").click()
        page.wait_for_selector("button:has-text('Study Plan')", timeout=15000)
        page.locator("button:has-text('Study Plan')").first.click()
        page.wait_for_selector("text=STEP 1", timeout=15000)
        page.wait_for_timeout(500)
        # Click Step 1 card header button to expand Simple Guide & Key Points
        page.locator("button:has-text('STEP 1')").first.click()
        page.wait_for_selector("text=Simple Guide & Key Points", timeout=10000)
        page.wait_for_timeout(450)
        page.screenshot(path=str(OUT_DIR / "ui_03_course_workspace.png"))
        print("[UI] Captured ui_03_course_workspace.png (Study Plan + Simple Guide)")

        # 5. Ask AI Side Tutor Drawer (clicking Ask AI Follow-Up from Step 1)
        page.get_by_role("button", name="Ask AI Follow-Up").first.click()
        page.wait_for_selector("aside.tutor-drawer", timeout=10000)
        page.wait_for_timeout(1200)
        # Ensure we have at least one assistant reply visible (not "Thinking…")
        if page.locator("aside.tutor-drawer .tutor-ai").count() == 0:
            ask_input = page.locator("aside.tutor-drawer input[aria-label='Ask a follow-up question']").first
            ask_input.fill("Explain process scheduling simply with key points to remember")
            page.locator("aside.tutor-drawer button[aria-label='Send question']").click()
            page.wait_for_selector("aside.tutor-drawer .tutor-cite", timeout=15000)
            page.wait_for_timeout(500)
        else:
            page.wait_for_timeout(600)
        page.screenshot(path=str(OUT_DIR / "ui_11_ask_ai_tutor.png"))
        print("[UI] Captured ui_11_ask_ai_tutor.png")

        # Close drawer
        close_btn = page.locator("button[aria-label='Close Ask AI']")
        if close_btn.count() > 0:
            close_btn.click()
            page.wait_for_timeout(250)

        # 6. Material Detail & Clean 3-Tab AI Summary (Relational Database Systems)
        page.locator("aside nav a", has_text="Relational Database Systems").click()
        page.wait_for_selector("text=Lecture 04", timeout=15000)
        page.locator("a", has_text="Lecture 04").first.click()
        page.wait_for_selector("text=Summary", timeout=15000)
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT_DIR / "ui_04_material_ai_summary.png"))
        print("[UI] Captured ui_04_material_ai_summary.png")

        # 7. Quiz Runner & Quiz Results
        page.locator("button:has-text('Quizzes')").first.click()
        page.wait_for_timeout(350)
        page.locator("a", has_text="Start").first.click()
        page.wait_for_selector("text=QUESTION 1 OF", timeout=15000)
        fieldsets = page.locator("fieldset")
        count = fieldsets.count()
        assert count >= 3, f"Expected >= 3 questions, got {count}"
        for i in range(count):
            fieldsets.nth(i).locator("button.option-btn").nth(1).click()
        page.wait_for_timeout(250)
        page.screenshot(path=str(OUT_DIR / "ui_05_quiz_runner.png"))
        print("[UI] Captured ui_05_quiz_runner.png")

        page.get_by_role("button", name="Submit Quiz & View Feedback").click()
        page.wait_for_selector("text=Quiz Results", timeout=15000)
        page.wait_for_timeout(450)
        page.screenshot(path=str(OUT_DIR / "ui_06_quiz_results.png"))
        print("[UI] Captured ui_06_quiz_results.png")

        # 8. Mobile Responsive Check (390x844)
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{BASE_URL}/", wait_until="networkidle")
        page.wait_for_selector("text=My Subjects", timeout=15000)
        page.wait_for_timeout(450)
        page.screenshot(path=str(OUT_DIR / "ui_10_mobile_responsive.png"))
        print("[UI] Captured ui_10_mobile_responsive.png")

        # 9. Admin Panel with Users + Security Audit Log (Desktop, tall viewport so full audit log shows)
        page.set_viewport_size({"width": 1366, "height": 960})
        page.goto(f"{BASE_URL}/", wait_until="networkidle")
        page.get_by_role("button", name="Sign Out").click()
        page.wait_for_url(f"{BASE_URL}/login", timeout=15000)
        page.get_by_role("button", name="Admin Demo").click()
        page.locator("form button[type='submit']").click()
        page.wait_for_url(f"{BASE_URL}/", timeout=20000)
        page.get_by_role("link", name="Admin").click()
        page.wait_for_selector("text=System Administration", timeout=15000)
        page.wait_for_selector("text=Recent Security Audit Log", timeout=15000)
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT_DIR / "ui_09_admin_panel.png"), full_page=True)
        print("[UI] Captured ui_09_admin_panel.png (with Security Audit Log)")

        browser.close()

    print(f"\n[UI SUMMARY] Console errors: {len(console_errors)}, Page errors: {len(page_errors)}, Failed API calls: {len(failed_requests)}")
    if console_errors:
        print("Console errors:", console_errors)
    if page_errors:
        print("Page errors:", page_errors)
    if failed_requests:
        print("Failed requests:", failed_requests)
    if console_errors or page_errors or failed_requests:
        sys.exit(1)
    print("[UI] ALL LIVE CLOUD BROWSER CHECKS PASSED WITH ZERO ERRORS!")


if __name__ == "__main__":
    run()
