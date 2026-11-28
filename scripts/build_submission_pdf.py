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

    # 1. Save base copy as destination PPTX so source is untouched
    pres.SaveAs(dst_pptx)
    print(f"Saved base copy to: {dst_pptx}")

    # 2. Update Slide 1 Header with Roll Number
    s1 = pres.Slides(1)
    s1.Shapes(1).TextFrame.TextRange.Text = "CampusFest Mumbai · Challenge B, sponsorship cash before the festival · Anand Shinde · Roll: 23b0680"
    print("Slide 1 header updated")

    # 3. Duplicate Slide 3 to form Slide 4
    s4 = pres.Slides(3).Duplicate()
    for i in range(s4.Shapes.Count, 2, -1):
        s4.Shapes(i).Delete()

    s4.Shapes(1).TextFrame.TextRange.Text = "Deliverables & Submission Links · Challenge B, Sponsorship Growth · Anand Shinde · Roll: 23b0680"
    s4.Shapes(2).TextFrame.TextRange.Text = "Project Links: Working Product, Codebase & Documentation"

    def bgr(r, g, b): return r + (g << 8) + (b << 16)
    COLOR_HEADER_BG = bgr(228, 228, 232) # #E4E4E8 (matches Slide 2/3 table header)
    COLOR_BORDER = bgr(200, 196, 196)    # #C4C4C8 (matches Slide 2/3 borders)
    COLOR_INDIGO = bgr(63, 59, 209)      # #3F3BD1 (matches Slide 2/3 header text)
    COLOR_NAVY = bgr(20, 24, 58)         # #14183A (matches Slide 2/3 body text)
    COLOR_BLUE = bgr(37, 99, 235)        # #2563EB (clickable link blue)
    COLOR_ROW_EVEN = bgr(251, 251, 254)  # #FBFBFE
    COLOR_ROW_ODD = bgr(255, 255, 255)   # #FFFFFF

    # Add Table: 5 rows (1 header + 4 data), 2 cols
    # Position: Left=49.0, Top=105.0, Width=863.0, Height=340.0 (exact match to Slide 2 Table)
    tbl_shape = s4.Shapes.AddTable(5, 2, 49.0, 105.0, 863.0, 340.0)
    tbl = tbl_shape.Table
    tbl.Columns(1).Width = 275.0
    tbl.Columns(2).Width = 588.0

    # Header Row
    headers = ["Deliverable", "Direct Access Link"]
    for c_idx, h_text in enumerate(headers, start=1):
        cell = tbl.Cell(1, c_idx)
        cell.Shape.Fill.Solid()
        cell.Shape.Fill.ForeColor.RGB = COLOR_HEADER_BG
        tr = cell.Shape.TextFrame.TextRange
        tr.Text = h_text
        tr.Font.Name = "Arial"
        tr.Font.Size = 12.0
        tr.Font.Bold = True
        tr.Font.Color.RGB = COLOR_INDIGO
        cell.Shape.TextFrame.MarginLeft = 12.0
        cell.Shape.TextFrame.MarginRight = 12.0
        cell.Shape.TextFrame.MarginTop = 8.0
        cell.Shape.TextFrame.MarginBottom = 8.0

    rows_data = [
        ("1. Working Product (Live Command Center)",
         "https://shindeanand-587.github.io/campusfest-sponsorship-growth-center/",
         "https://shindeanand-587.github.io/campusfest-sponsorship-growth-center/"),
        ("2. GitHub Repository (Codebase & Tests)",
         "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center",
         "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center"),
        ("3. Strategy Documentation (Google Docs)",
         "https://docs.google.com/document/d/1Z_rVYjjjxZDqywr3ZgdVAU_hv82TjR3C/edit?usp=sharing",
         "https://docs.google.com/document/d/1Z_rVYjjjxZDqywr3ZgdVAU_hv82TjR3C/edit?usp=sharing&ouid=104552461823554388127&rtpof=true&sd=true"),
        ("4. Strategy Documentation (GitHub Mirror)",
         "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center#readme",
         "https://github.com/shindeanand-587/campusfest-sponsorship-growth-center#readme"),
    ]

    for r_idx, (title, display_url, target_url) in enumerate(rows_data, start=2):
        row_bg = COLOR_ROW_EVEN if r_idx % 2 == 0 else COLOR_ROW_ODD

        # Cell 1: Deliverable Title
        cell1 = tbl.Cell(r_idx, 1)
        cell1.Shape.Fill.Solid()
        cell1.Shape.Fill.ForeColor.RGB = row_bg
        tr1 = cell1.Shape.TextFrame.TextRange
        tr1.Text = title
        tr1.Font.Name = "Arial"
        tr1.Font.Size = 12.0
        tr1.Font.Bold = True
        tr1.Font.Color.RGB = COLOR_NAVY
        cell1.Shape.TextFrame.MarginLeft = 12.0
        cell1.Shape.TextFrame.MarginRight = 12.0
        cell1.Shape.TextFrame.MarginTop = 14.0
        cell1.Shape.TextFrame.MarginBottom = 14.0

        # Cell 2: URL Link
        cell2 = tbl.Cell(r_idx, 2)
        cell2.Shape.Fill.Solid()
        cell2.Shape.Fill.ForeColor.RGB = row_bg
        tr2 = cell2.Shape.TextFrame.TextRange
        tr2.Text = display_url
        tr2.Font.Name = "Arial"
        tr2.Font.Size = 11.5
        tr2.Font.Bold = False
        tr2.Font.Color.RGB = COLOR_BLUE
        tr2.ActionSettings(1).Hyperlink.Address = target_url
        cell2.Shape.TextFrame.MarginLeft = 12.0
        cell2.Shape.TextFrame.MarginRight = 12.0
        cell2.Shape.TextFrame.MarginTop = 14.0
        cell2.Shape.TextFrame.MarginBottom = 14.0

    # Apply subtle borders to ALL cells in the table (matching Slide 2)
    for r in range(1, tbl.Rows.Count + 1):
        for c in range(1, tbl.Columns.Count + 1):
            cell = tbl.Cell(r, c)
            for b_idx in range(1, 5): # Left, Top, Right, Bottom
                b = cell.Borders(b_idx)
                b.Visible = -1
                b.Weight = 1.0
                b.ForeColor.RGB = COLOR_BORDER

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
