import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:5173"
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

        # 1. Login Page
        page.goto(f"{BASE_URL}/login", wait_until="networkidle")
        page.wait_for_selector("h1")
        page.screenshot(path=str(OUT_DIR / "ui_01_login.png"))
        print("[UI] Captured ui_01_login.png")

        # Sign in as Demo Student
        page.get_by_role("button", name="Fill Student Demo").click()
        page.get_by_role("button", name="Sign In to StudyFlow").click()
        page.wait_for_url(f"{BASE_URL}/", timeout=10000)
        page.wait_for_selector("text=Your Course Workspaces", timeout=10000)
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT_DIR / "ui_02_dashboard.png"))
        print("[UI] Captured ui_02_dashboard.png")

        # 2. Course Workspace (Relational Database Systems)
        page.get_by_role("link", name="Relational Database Systems").click()
        page.wait_for_selector("text=Study Materials", timeout=10000)
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT_DIR / "ui_03_course_workspace.png"))
        print("[UI] Captured ui_03_course_workspace.png")

        # 3. Material Detail & Structured AI Summary
        page.get_by_role("link", name="Lecture 04: Normalization, B-Tree Indexes & ACID Transactions").click()
        page.wait_for_selector("text=Structured Summaries", timeout=10000)
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT_DIR / "ui_04_material_ai_summary.png"))
        print("[UI] Captured ui_04_material_ai_summary.png")

        # Verify native <dialog> delete confirmation opens & cancels cleanly
        page.get_by_role("button", name="Delete Material & Outputs").click()
        page.wait_for_selector("dialog[open]", timeout=5000)
        page.get_by_role("button", name="Keep Material").click()
        page.wait_for_timeout(200)
        print("[UI] Verified native <dialog> confirm modal open/cancel")

        # 4. Quiz Runner -> Take Quiz & View Detailed Feedback
        page.get_by_role("link", name="Start Quiz").first.click()
        page.wait_for_selector("text=QUESTION 1 OF", timeout=10000)
        # Select options for all visible questions
        fieldsets = page.locator("fieldset")
        count = fieldsets.count()
        assert count >= 3, f"Expected >= 3 questions, got {count}"
        for i in range(count):
            fieldsets.nth(i).locator("button.option-btn").nth(1).click()
        page.wait_for_timeout(250)
        page.screenshot(path=str(OUT_DIR / "ui_05_quiz_runner.png"))
        print("[UI] Captured ui_05_quiz_runner.png")

        page.get_by_role("button", name="Submit Quiz & View Feedback").click()
        page.wait_for_selector("text=Quiz Results", timeout=10000)
        page.wait_for_timeout(350)
        page.screenshot(path=str(OUT_DIR / "ui_06_quiz_results.png"))
        print("[UI] Captured ui_06_quiz_results.png")

        # 5. Progress & Weak-Topic Analytics
        page.get_by_role("link", name="Progress & Weak Topics").click()
        page.wait_for_selector("text=Score Progression Over Time", timeout=10000)
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT_DIR / "ui_07_progress_analytics.png"))
        print("[UI] Captured ui_07_progress_analytics.png")

        # 6. Peer Challenges & Pair Quizzes
        page.get_by_role("link", name="Peer & Pair Quizzes").click()
        page.wait_for_selector("text=Peer Challenges & Pair Quizzes", timeout=10000)
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT_DIR / "ui_08_peer_challenges.png"))
        print("[UI] Captured ui_08_peer_challenges.png")

        # 7. Mobile Responsive Check (390x844)
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{BASE_URL}/progress", wait_until="networkidle")
        page.wait_for_selector("text=Progress & Weak-Topic Analytics", timeout=10000)
        page.wait_for_timeout(350)
        page.screenshot(path=str(OUT_DIR / "ui_10_mobile_responsive.png"))
        print("[UI] Captured ui_10_mobile_responsive.png")

        # 8. Admin Panel Check (Desktop)
        page.set_viewport_size({"width": 1366, "height": 860})
        page.goto(f"{BASE_URL}/", wait_until="networkidle")
        page.get_by_role("button", name="Sign Out").click()
        page.wait_for_url(f"{BASE_URL}/login", timeout=10000)
        page.get_by_role("button", name="Fill Admin Demo").click()
        page.get_by_role("button", name="Sign In to StudyFlow").click()
        page.wait_for_url(f"{BASE_URL}/", timeout=10000)
        page.get_by_role("link", name="Admin Panel").click()
        page.wait_for_selector("text=System Administration", timeout=10000)
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT_DIR / "ui_09_admin_panel.png"))
        print("[UI] Captured ui_09_admin_panel.png")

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
    print("[UI] ALL LIVE BROWSER CHECKS PASSED WITH ZERO ERRORS!")


if __name__ == "__main__":
    run()
