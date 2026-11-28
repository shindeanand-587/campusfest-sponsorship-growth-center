import win32com.client
import os
import sys

def main():
    src_pptx = os.path.abspath("CampusFest Mumbai Sponsorship Growth Strategy.pptx")
    dst_pptx = os.path.abspath("Risalabs_assignment_23b0680_Anand_Shinde.pptx")
    dst_pdf = os.path.abspath("Risalabs_assignment_23b0680_Anand_Shinde.pdf")

    print(f"Opening source: {src_pptx}")
    app = win32com.client.Dispatch("PowerPoint.Application")
    pres = app.Presentations.Open(src_pptx, WithWindow=False)

    # 1. Save immediately as destination PPTX so source is untouched
    pres.SaveAs(dst_pptx)
    print(f"Saved base copy to: {dst_pptx}")

    # 2. Update Slide 1 Header with Roll Number
    s1 = pres.Slides(1)
    sh1 = s1.Shapes(1)
    s1_text = "CampusFest Mumbai · Challenge B, sponsorship cash before the festival · Anand Shinde · Roll: 23b0680"
    sh1.TextFrame.TextRange.Text = s1_text
    print(f"Slide 1 header updated: {s1_text}")

    # 3. Duplicate Slide 3 to form Slide 4
    s4 = pres.Slides(3).Duplicate()
    print("Slide 4 created via duplication")

    # Clean old shapes on Slide 4 except Header (Shape 1 & Shape 2)
    # Shape 1 = Eyebrow, Shape 2 = Title
    for i in range(s4.Shapes.Count, 2, -1):
        s4.Shapes(i).Delete()

    # Update Slide 4 Header
    s4.Shapes(1).TextFrame.TextRange.Text = "Deliverables & Submission Links · Challenge B, Sponsorship Growth · Anand Shinde · Roll: 23b0680"
    s4.Shapes(2).TextFrame.TextRange.Text = "Links: Working Product, Codebase & Strategy Runbook"

    # Define Card constants
    TOP = 96.0
    HEIGHT = 308.0
    WIDTH = 277.0
    LEFTS = [48.0, 341.0, 635.0]

    # RGB Helper (PowerPoint uses Windows BGR format: R + G*256 + B*65536)
    def bgr(r, g, b):
        return r + (g << 8) + (b << 16)

    COLOR_BG_CARD = bgr(251, 251, 254)   # #FBFBFE off-white
    COLOR_BORDER = bgr(217, 219, 234)    # #D9DBEA subtle border
    COLOR_INDIGO = bgr(63, 59, 209)      # #3F3BD1 electric indigo
    COLOR_NAVY = bgr(20, 24, 58)         # #14183A midnight navy
    COLOR_MUTED = bgr(69, 74, 102)       # #454A66 slate muted
    COLOR_BLUE = bgr(37, 99, 235)        # #2563EB link blue
    COLOR_PEACH = bgr(255, 195, 143)     # #FFC38F warm peach
    COLOR_WHITE = bgr(246, 246, 251)     # #F6F6FB soft white

    # Helper to add card
    def create_card(left, top, width, height):
        card = s4.Shapes.AddShape(1, left, top, width, height) # 1 = msoShapeRectangle
        card.Fill.Solid()
        card.Fill.ForeColor.RGB = COLOR_BG_CARD
        card.Line.Visible = -1 # True
        card.Line.ForeColor.RGB = COLOR_BORDER
        card.Line.Weight = 1.0
        return card

    # Card 1: Working Product
    c1 = create_card(LEFTS[0], TOP, WIDTH, HEIGHT)
    tb1 = s4.Shapes.AddTextbox(1, LEFTS[0] + 10, TOP + 8, WIDTH - 20, HEIGHT - 16)
    tf1 = tb1.TextFrame
    tf1.WordWrap = True
    tf1.MarginLeft = 0; tf1.MarginTop = 0; tf1.MarginRight = 0; tf1.MarginBottom = 0

    tr1 = tf1.TextRange
    tr1.Text = (
        "LIVE WEB APPLICATION\r"
        "Sponsor Growth Center\r"
        "Interactive command center & embedded AI copilot grounded on live campaign data.\r"
        "🔗 Open Live Web App (GitHub Pages) →\r"
        "https://shindeanand-587.github.io/campusfest-sponsorship-growth-center/\r"
        "Key System Capabilities:\r"
        "• Funnel Analytics: Targets vs actuals (24/28 partners, ₹22.4L confirmed), unit economics & CAC.\r"
        "• Embedded AI Copilot: 2-way insight-to-action execution; creates trackable tasks with user confirmation.\r"
        "• Safe & Grounded: Strict refusal guardrails for out-of-scope questions (e.g. ticket prices).\r"
        "• Scenario Simulator: Dynamic budget reallocation and historical date snapshot backtesting."
    )

    # Style Card 1 paragraphs
    p = tr1.Paragraphs(1)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_INDIGO
    p = tr1.Paragraphs(2)
    p.Font.Name = "Arial"; p.Font.Size = 13.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    p = tr1.Paragraphs(3)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_MUTED
    p = tr1.Paragraphs(4)
    p.Font.Name = "Arial"; p.Font.Size = 10.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_BLUE
    p.ActionSettings(1).Hyperlink.Address = "https://shindeanand-587.github.io/campusfest-sponsorship-growth-center/"
    p = tr1.Paragraphs(5)
    p.Font.Name = "Arial"; p.Font.Size = 8.0; p.Font.Bold = False; p.Font.Color.RGB = COLOR_MUTED
    p = tr1.Paragraphs(6)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    for p_i in [7, 8, 9, 10]:
        p = tr1.Paragraphs(p_i)
        p.Font.Name = "Arial"; p.Font.Size = 8.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_NAVY

    # Card 2: GitHub Repository
    c2 = create_card(LEFTS[1], TOP, WIDTH, HEIGHT)
    tb2 = s4.Shapes.AddTextbox(1, LEFTS[1] + 10, TOP + 8, WIDTH - 20, HEIGHT - 16)
    tf2 = tb2.TextFrame
    tf2.WordWrap = True
    tf2.MarginLeft = 0; tf2.MarginTop = 0; tf2.MarginRight = 0; tf2.MarginBottom = 0

    tr2 = tf2.TextRange
    tr2.Text = (
        "OPEN SOURCE REPOSITORY\r"
        "GitHub Codebase & Tests\r"
        "Production-ready codebase, automated test suites, and extraction scripts.\r"
        "🔗 View Repository on GitHub →\r"
        "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center\r"
        "Repository Highlights:\r"
        "• 207 Automated Tests: 147 data engine + 60 Copilot tests passed with 100% pass rate.\r"
        "• Modern Stack: React 19, Tailwind CSS, Vite, and standalone offline build engine.\r"
        "• Verifiable Provenance: Raw Excel datasets and export pipeline scripts included.\r"
        "• Vercel Ready: Pre-configured vercel.json for instant 1-click cloud edge deployment."
    )

    p = tr2.Paragraphs(1)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_INDIGO
    p = tr2.Paragraphs(2)
    p.Font.Name = "Arial"; p.Font.Size = 13.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    p = tr2.Paragraphs(3)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_MUTED
    p = tr2.Paragraphs(4)
    p.Font.Name = "Arial"; p.Font.Size = 10.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_BLUE
    p.ActionSettings(1).Hyperlink.Address = "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center"
    p = tr2.Paragraphs(5)
    p.Font.Name = "Arial"; p.Font.Size = 8.0; p.Font.Bold = False; p.Font.Color.RGB = COLOR_MUTED
    p = tr2.Paragraphs(6)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    for p_i in [7, 8, 9, 10]:
        p = tr2.Paragraphs(p_i)
        p.Font.Name = "Arial"; p.Font.Size = 8.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_NAVY

    # Card 3: Documentation
    c3 = create_card(LEFTS[2], TOP, WIDTH, HEIGHT)
    tb3 = s4.Shapes.AddTextbox(1, LEFTS[2] + 10, TOP + 8, WIDTH - 20, HEIGHT - 16)
    tf3 = tb3.TextFrame
    tf3.WordWrap = True
    tf3.MarginLeft = 0; tf3.MarginTop = 0; tf3.MarginRight = 0; tf3.MarginBottom = 0

    tr3 = tf3.TextRange
    tr3.Text = (
        "PRODUCT OPS DOCUMENTATION\r"
        "Executive README & Guide\r"
        "Exhaustive 560-line APM strategy document, calculations, schemas & tradeoffs.\r"
        "🔗 View README on Google Drive →\r"
        "🔗 View README on GitHub (#readme) →\r"
        "Documentation Contents:\r"
        "• Baseline Audit: Identified & corrected 7 key working assumptions against the raw data.\r"
        "• RICE Prioritization: Step-by-step scoring formulas for all 5 growth bets.\r"
        "• Operational Runbooks: SLA triggers, 48h close-or-kill rules, and stop thresholds.\r"
        "• Candidate Metadata: Anand Shinde (Roll: 23b0680), IIT Bombay Campus Season 2026-27."
    )

    p = tr3.Paragraphs(1)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_INDIGO
    p = tr3.Paragraphs(2)
    p.Font.Name = "Arial"; p.Font.Size = 13.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    p = tr3.Paragraphs(3)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_MUTED
    p = tr3.Paragraphs(4)
    p.Font.Name = "Arial"; p.Font.Size = 10.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_BLUE
    p.ActionSettings(1).Hyperlink.Address = "https://docs.google.com/document/d/1Z_rVYjjjxZDqywr3ZgdVAU_hv82TjR3C/edit?usp=sharing&ouid=104552461823554388127&rtpof=true&sd=true"
    p = tr3.Paragraphs(5)
    p.Font.Name = "Arial"; p.Font.Size = 10.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_BLUE
    p.ActionSettings(1).Hyperlink.Address = "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center#readme"
    p = tr3.Paragraphs(6)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    for p_i in [7, 8, 9, 10]:
        p = tr3.Paragraphs(p_i)
        p.Font.Name = "Arial"; p.Font.Size = 8.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_NAVY

    # Bottom Dark Banner
    banner = s4.Shapes.AddShape(1, 48.0, 416.0, 864.0, 84.0)
    banner.Fill.Solid()
    banner.Fill.ForeColor.RGB = COLOR_NAVY
    banner.Line.Visible = 0 # False

    tb_b = s4.Shapes.AddTextbox(1, 58.0, 420.0, 844.0, 76.0)
    tf_b = tb_b.TextFrame
    tf_b.WordWrap = True
    tf_b.MarginLeft = 0; tf_b.MarginTop = 0; tf_b.MarginRight = 0; tf_b.MarginBottom = 0

    tr_b = tf_b.TextRange
    tr_b.Text = (
        "How to review this submission:\r"
        "Click any link above to test the live interactive product, review the open-source code, or read the full strategy documentation.\r"
        "Reproducibility & Verification: Every model, conversion funnel rate, and AI response is 100% reproducible directly in the browser or via automated CLI tests. Candidate: Anand Shinde (Roll: 23b0680) · IIT Bombay · RISA Labs Growth APM Assignment."
    )

    p = tr_b.Paragraphs(1)
    p.Font.Name = "Arial"; p.Font.Size = 11.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_PEACH
    p = tr_b.Paragraphs(2)
    p.Font.Name = "Arial"; p.Font.Size = 9.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_WHITE
    p = tr_b.Paragraphs(3)
    p.Font.Name = "Arial"; p.Font.Size = 9.0; p.Font.Bold = False; p.Font.Color.RGB = bgr(213, 215, 242)

    # Save presentation
    pres.Save()
    print("Presentation saved successfully")

    # Export to PDF (32 = ppSaveAsPDF)
    pres.SaveAs(dst_pdf, 32)
    print(f"Exported PDF to: {dst_pdf}")
    print(f"PDF size: {os.path.getsize(dst_pdf)} bytes")

    pres.Close()
    app.Quit()
    print("ALL DONE SUCCESSFULLY!")

if __name__ == "__main__":
    main()
