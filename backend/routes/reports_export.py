"""
Report Export Routes — PDF and Excel downloads
"""
import io
import os
from flask import Blueprint, send_file, current_app, request
from flask_login import login_required
from models import db, MonthlyCollection, Member, LoanTransaction, FineRecord
from sqlalchemy import and_
from utils.helpers import month_name, format_inr
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('reports_export', __name__, url_prefix='/api/export')


# ─── Excel Export ────────────────────────────────────────────────────────────

@bp.route('/monthly-excel/<int:month>/<int:year>', methods=['GET'])
@login_required
def export_monthly_excel(month, year):
    """Export monthly register as Excel (.xlsx)"""
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
        from openpyxl.utils import get_column_letter

        rows = db.session.query(MonthlyCollection, Member)\
            .join(Member, MonthlyCollection.member_id == Member.id)\
            .filter(and_(
                MonthlyCollection.collection_month == month,
                MonthlyCollection.collection_year == year
            )).order_by(Member.full_name).all()

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = f"{month_name(month)}-{year}"

        # Title
        ws.merge_cells('A1:M1')
        ws['A1'] = f"Samaj Society — Monthly Collection Register — {month_name(month)} {year}"
        ws['A1'].font = Font(bold=True, size=14)
        ws['A1'].alignment = Alignment(horizontal='center')

        # Header row
        navy_fill = PatternFill(fill_type='solid', fgColor='001F3F')
        white_font = Font(bold=True, color='FFFFFF')
        headers = ['Sr', 'Member ID', 'Member Name', 'Monthly Amt',
                   'Fine', 'Loan Given', 'Loan Submit', 'Remaining Loan',
                   'Total Amount', 'Cash Received', 'Status', 'Date', 'Mode']
        for col_num, header in enumerate(headers, 1):
            cell = ws.cell(row=2, column=col_num, value=header)
            cell.fill = navy_fill
            cell.font = white_font
            cell.alignment = Alignment(horizontal='center')

        # Data rows
        totals = {k: 0 for k in ('monthly', 'fine', 'loan_rep', 'total', 'cash')}
        for idx, (coll, member) in enumerate(rows, 1):
            lb = current_app.calculation_service.calculate_member_loan_balance(member.id)
            row_data = [
                idx, member.member_id, member.full_name,
                float(coll.monthly_amount), float(coll.fine_amount),
                '-', float(coll.loan_repayment), lb['remaining_loan'],
                coll.total_amount, float(coll.cash_received),
                coll.payment_status.upper(),
                coll.payment_date.strftime('%d-%m-%Y') if coll.payment_date else '',
                coll.payment_mode or 'CASH'
            ]
            ws.append(row_data)
            totals['monthly'] += float(coll.monthly_amount)
            totals['fine']    += float(coll.fine_amount)
            totals['loan_rep'] += float(coll.loan_repayment)
            totals['total']   += coll.total_amount
            totals['cash']    += float(coll.cash_received)

            # Colour pending rows
            if coll.payment_status == 'pending':
                for c in range(1, 14):
                    ws.cell(row=idx + 2, column=c).fill = PatternFill(fill_type='solid', fgColor='FFE5E5')

        # Totals row
        total_row = len(rows) + 3
        ws.cell(row=total_row, column=1, value='TOTAL').font = Font(bold=True)
        ws.cell(row=total_row, column=4, value=totals['monthly']).font = Font(bold=True)
        ws.cell(row=total_row, column=5, value=totals['fine']).font = Font(bold=True)
        ws.cell(row=total_row, column=7, value=totals['loan_rep']).font = Font(bold=True)
        ws.cell(row=total_row, column=9, value=totals['total']).font = Font(bold=True)
        ws.cell(row=total_row, column=10, value=totals['cash']).font = Font(bold=True)

        # Column widths
        col_widths = [5, 12, 25, 14, 10, 12, 14, 18, 14, 14, 10, 12, 8]
        for i, w in enumerate(col_widths, 1):
            ws.column_dimensions[get_column_letter(i)].width = w

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        filename = f"collection_{month_name(month)}_{year}.xlsx"
        return send_file(buf, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                         as_attachment=True, download_name=filename)

    except Exception as e:
        logger.error(f"Excel export error: {e}")
        return {'error': 'Export failed'}, 500


@bp.route('/outstanding-loans-excel', methods=['GET'])
@login_required
def export_outstanding_loans_excel():
    """Export outstanding loans as Excel"""
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment
        from openpyxl.utils import get_column_letter

        members = Member.query.filter_by(is_active=True).all()

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Outstanding Loans"
        ws.merge_cells('A1:E1')
        ws['A1'] = "Samaj Society — Outstanding Loan Report"
        ws['A1'].font = Font(bold=True, size=14)
        ws['A1'].alignment = Alignment(horizontal='center')

        navy_fill = PatternFill(fill_type='solid', fgColor='001F3F')
        white_font = Font(bold=True, color='FFFFFF')
        for col, header in enumerate(['Member ID', 'Name', 'Mobile', 'Total Loan', 'Remaining Loan'], 1):
            cell = ws.cell(row=2, column=col, value=header)
            cell.fill = navy_fill
            cell.font = white_font

        total_remaining = 0
        row_num = 3
        for member in members:
            lb = current_app.calculation_service.calculate_member_loan_balance(member.id)
            if lb['remaining_loan'] > 0:
                ws.append([member.member_id, member.full_name, member.mobile,
                            lb['total_loan_taken'], lb['remaining_loan']])
                total_remaining += lb['remaining_loan']
                row_num += 1

        ws.cell(row=row_num, column=1, value='TOTAL').font = Font(bold=True)
        ws.cell(row=row_num, column=5, value=total_remaining).font = Font(bold=True)

        for i, w in enumerate([12, 25, 15, 14, 14], 1):
            ws.column_dimensions[get_column_letter(i)].width = w

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return send_file(buf, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                         as_attachment=True, download_name='outstanding_loans.xlsx')

    except Exception as e:
        logger.error(f"Loan export error: {e}")
        return {'error': 'Export failed'}, 500


# ─── PDF Export ───────────────────────────────────────────────────────────────

@bp.route('/monthly-pdf/<int:month>/<int:year>', methods=['GET'])
@login_required
def export_monthly_pdf(month, year):
    """Export monthly register as PDF"""
    try:
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib import colors
        from reportlab.lib.units import cm

        rows = db.session.query(MonthlyCollection, Member)\
            .join(Member, MonthlyCollection.member_id == Member.id)\
            .filter(and_(
                MonthlyCollection.collection_month == month,
                MonthlyCollection.collection_year == year
            )).order_by(Member.full_name).all()

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=landscape(A4),
                                 leftMargin=1*cm, rightMargin=1*cm,
                                 topMargin=1.5*cm, bottomMargin=1.5*cm)

        styles = getSampleStyleSheet()
        navy = colors.HexColor('#001F3F')
        saffron = colors.HexColor('#FF9933')

        title_style = ParagraphStyle('title', parent=styles['Heading1'],
                                      textColor=navy, alignment=1, fontSize=14)
        sub_style = ParagraphStyle('sub', parent=styles['Normal'],
                                    textColor=saffron, alignment=1, fontSize=10)

        elements = [
            Paragraph("Samaj Society", title_style),
            Paragraph(f"Monthly Collection Register — {month_name(month)} {year}", sub_style),
            Spacer(1, 0.4*cm),
        ]

        # Table data
        table_data = [['Sr', 'ID', 'Name', 'Monthly', 'Fine',
                        'Loan Pay', 'Rem.Loan', 'Total', 'Cash', 'Status']]

        for idx, (coll, member) in enumerate(rows, 1):
            lb = current_app.calculation_service.calculate_member_loan_balance(member.id)
            table_data.append([
                str(idx), member.member_id, member.full_name[:20],
                f"₹{float(coll.monthly_amount):,.0f}",
                f"₹{float(coll.fine_amount):,.0f}",
                f"₹{float(coll.loan_repayment):,.0f}",
                f"₹{lb['remaining_loan']:,.0f}",
                f"₹{coll.total_amount:,.0f}",
                f"₹{float(coll.cash_received):,.0f}",
                coll.payment_status.upper(),
            ])

        col_widths = [1*cm, 2*cm, 5*cm, 2.2*cm, 1.8*cm,
                      2.2*cm, 2.5*cm, 2.2*cm, 2.2*cm, 2*cm]
        t = Table(table_data, colWidths=col_widths, repeatRows=1)
        t.setStyle(TableStyle([
            ('BACKGROUND',  (0,0), (-1,0), navy),
            ('TEXTCOLOR',   (0,0), (-1,0), colors.white),
            ('FONTNAME',    (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE',    (0,0), (-1,-1), 8),
            ('GRID',        (0,0), (-1,-1), 0.5, colors.grey),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F5F5F5')]),
            ('ALIGN',       (3,0), (-1,-1), 'RIGHT'),
            ('VALIGN',      (0,0), (-1,-1), 'MIDDLE'),
            ('PADDING',     (0,0), (-1,-1), 4),
        ]))
        elements.append(t)

        doc.build(elements)
        buf.seek(0)
        filename = f"collection_{month_name(month)}_{year}.pdf"
        return send_file(buf, mimetype='application/pdf',
                         as_attachment=True, download_name=filename)

    except Exception as e:
        logger.error(f"PDF export error: {e}")
        return {'error': 'Export failed'}, 500
