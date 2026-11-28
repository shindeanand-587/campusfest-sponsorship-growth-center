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

    # Define Card constants (expanded height to fill slide beautifully without bottom banner)
    TOP = 100.0
    HEIGHT = 405.0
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
    create_card(LEFTS[0], TOP, WIDTH, HEIGHT)
    tb1 = s4.Shapes.AddTextbox(1, LEFTS[0] + 12, TOP + 12, WIDTH - 24, HEIGHT - 24)
    tf1 = tb1.TextFrame
    tf1.WordWrap = True
    tf1.MarginLeft = 0; tf1.MarginTop = 0; tf1.MarginRight = 0; tf1.MarginBottom = 0

    tr1 = tf1.TextRange
    tr1.Text = (
        "LIVE WORKING PRODUCT\r"
        "Sponsor Growth Center\r"
        "Interactive command center and embedded AI copilot built for CampusFest Mumbai.\r"
        "🔗 Open Live Web App →\r"
        "Core Capabilities:\r"
        "• Funnel Math: Real-time drop-offs, CAC, and targets vs. actuals (24/28 partners, ₹22.4L confirmed).\r"
        "• Embedded AI Copilot: 2-way insight-to-action execution; logs trackable tasks with user confirmation.\r"
        "• Anti-Hallucination: Strictly grounded; declines out-of-scope questions (e.g. ticket prices).\r"
        "• Scenario Simulator: Dynamic budget reallocation and historical date snapshot backtesting."
    )

    # Style Card 1 paragraphs (Matching Slides 1-3 font sizes: 11.5 - 12pt body, 16pt title)
    p = tr1.Paragraphs(1)
    p.Font.Name = "Arial"; p.Font.Size = 11.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_INDIGO
    p = tr1.Paragraphs(2)
    p.Font.Name = "Arial"; p.Font.Size = 16.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    p = tr1.Paragraphs(3)
    p.Font.Name = "Arial"; p.Font.Size = 12.0; p.Font.Bold = False; p.Font.Color.RGB = COLOR_MUTED
    p = tr1.Paragraphs(4)
    p.Font.Name = "Arial"; p.Font.Size = 12.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_BLUE
    p.ActionSettings(1).Hyperlink.Address = "https://shindeanand-587.github.io/campusfest-sponsorship-growth-center/"
    p = tr1.Paragraphs(5)
    p.Font.Name = "Arial"; p.Font.Size = 12.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    for p_i in [6, 7, 8, 9]:
        p = tr1.Paragraphs(p_i)
        p.Font.Name = "Arial"; p.Font.Size = 11.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_NAVY

    # Card 2: GitHub Repository
    create_card(LEFTS[1], TOP, WIDTH, HEIGHT)
    tb2 = s4.Shapes.AddTextbox(1, LEFTS[1] + 12, TOP + 12, WIDTH - 24, HEIGHT - 24)
    tf2 = tb2.TextFrame
    tf2.WordWrap = True
    tf2.MarginLeft = 0; tf2.MarginTop = 0; tf2.MarginRight = 0; tf2.MarginBottom = 0

    tr2 = tf2.TextRange
    tr2.Text = (
        "OPEN SOURCE CODEBASE\r"
        "GitHub Repository\r"
        "Production codebase with complete test suite, datasets, and Vercel edge deployment.\r"
        "🔗 View Repository on GitHub →\r"
        "Technical Highlights:\r"
        "• 207 Automated Tests: 147 data engine + 60 Copilot tests passed with 100% pass rate.\r"
        "• Modern Web Stack: Built with React 19, Tailwind CSS, Vite, and standalone offline build.\r"
        "• Vercel Ready: Pre-configured vercel.json for instant 1-click cloud edge deployment.\r"
        "• Verifiable Provenance: Includes raw Excel datasets and data pipeline export scripts."
    )

    p = tr2.Paragraphs(1)
    p.Font.Name = "Arial"; p.Font.Size = 11.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_INDIGO
    p = tr2.Paragraphs(2)
    p.Font.Name = "Arial"; p.Font.Size = 16.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    p = tr2.Paragraphs(3)
    p.Font.Name = "Arial"; p.Font.Size = 12.0; p.Font.Bold = False; p.Font.Color.RGB = COLOR_MUTED
    p = tr2.Paragraphs(4)
    p.Font.Name = "Arial"; p.Font.Size = 12.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_BLUE
    p.ActionSettings(1).Hyperlink.Address = "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center"
    p = tr2.Paragraphs(5)
    p.Font.Name = "Arial"; p.Font.Size = 12.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    for p_i in [6, 7, 8, 9]:
        p = tr2.Paragraphs(p_i)
        p.Font.Name = "Arial"; p.Font.Size = 11.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_NAVY

    # Card 3: Documentation
    create_card(LEFTS[2], TOP, WIDTH, HEIGHT)
    tb3 = s4.Shapes.AddTextbox(1, LEFTS[2] + 12, TOP + 12, WIDTH - 24, HEIGHT - 24)
    tf3 = tb3.TextFrame
    tf3.WordWrap = True
    tf3.MarginLeft = 0; tf3.MarginTop = 0; tf3.MarginRight = 0; tf3.MarginBottom = 0

    tr3 = tf3.TextRange
    tr3.Text = (
        "PRODUCT OPS RUNBOOK\r"
        "Executive README\r"
        "560-line exhaustive APM strategy guide, calculations, schemas, and trade-offs.\r"
        "🔗 Open on Google Drive →\r"
        "🔗 View on GitHub (#readme) →\r"
        "Document Contents:\r"
        "• Unit Economics: Sourced calculations correcting 7 key working assumptions.\r"
        "• RICE Scoring Matrix: Explicit formulas and rankings for all 5 growth bets.\r"
        "• Operational SLAs: Trigger thresholds, 48h close-or-kill rules, and stop signals.\r"
        "• Candidate Metadata: Anand Shinde · Roll: 23b0680 · IIT Bombay (2026-27 Season)."
    )

    p = tr3.Paragraphs(1)
    p.Font.Name = "Arial"; p.Font.Size = 11.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_INDIGO
    p = tr3.Paragraphs(2)
    p.Font.Name = "Arial"; p.Font.Size = 16.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    p = tr3.Paragraphs(3)
    p.Font.Name = "Arial"; p.Font.Size = 12.0; p.Font.Bold = False; p.Font.Color.RGB = COLOR_MUTED
    p = tr3.Paragraphs(4)
    p.Font.Name = "Arial"; p.Font.Size = 12.5; p.Font.Bold = True; p.Font.Color.RGB = COLOR_BLUE
    p.ActionSettings(1).Hyperlink.Address = "https://docs.google.com/document/d/1Z_rVYjjjxZDqywr3ZgdVAU_hv82TjR3C/edit?usp=sharing&ouid=104552461823554388127&rtpof=true&sd=true"
    p = tr3.Paragraphs(5)
    p.Font.Name = "Arial"; p.Font.Size = 12.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_BLUE
    p.ActionSettings(1).Hyperlink.Address = "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center#readme"
    p = tr3.Paragraphs(6)
    p.Font.Name = "Arial"; p.Font.Size = 12.0; p.Font.Bold = True; p.Font.Color.RGB = COLOR_NAVY
    for p_i in [7, 8, 9, 10]:
        p = tr3.Paragraphs(p_i)
        p.Font.Name = "Arial"; p.Font.Size = 11.5; p.Font.Bold = False; p.Font.Color.RGB = COLOR_NAVY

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
