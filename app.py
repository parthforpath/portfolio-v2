from flask import Flask, render_template, request, abort, send_from_directory, session, redirect, url_for, Response
import csv
import io
import json
import secrets
import smtplib
import sqlite3
from datetime import datetime, timedelta, timezone
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
from dotenv import load_dotenv
import logging

from utils.data_loader import (
    load_projects,
    load_project_by_slug,
    load_blogs,
    load_blog_by_slug,
    load_experiences,
)

logging.basicConfig(level=logging.DEBUG)

load_dotenv()

app = Flask(__name__)
DATA_FILE = os.getenv('FORM_SUBMISSIONS_FILE') or (
    '/tmp/form_submissions.json' if os.getenv('VERCEL') else 'form_submissions.json'
)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MSME_DOC_DIR = os.path.join(BASE_DIR, 'audit')
VANCO_MATERIAL_DIR = os.path.join(BASE_DIR, 'project_materials', 'vanco-beauty')
VANCO_DRAFT_DIR = os.path.join(BASE_DIR, 'static', 'vanco-draft')
MSME_DB_PATH = os.getenv('MSME_DB_PATH') or (
    '/tmp/msme_views.db' if os.getenv('VERCEL') else os.path.join(BASE_DIR, 'data', 'msme_views.db')
)
MSME_ADMIN_TOKEN = os.getenv('MSME_ADMIN_TOKEN')
app.secret_key = os.getenv('MSME_ADMIN_SECRET') or secrets.token_hex(32)

MSME_DOCUMENTS = {
    'audit': {
        '01-understanding-client.html': 'MSME-Outlet-Audit-What-Works-And-What-Needs-Fixing.html',
        '04-hour-estimates.md': 'MSME-Outlet-Task-Hour-Estimates.md',
    },
    'proposal': {
        '01-proposal-client.html': 'MSME-Outlet-Remediation-Proposal.html',
        'MSME-Outlet-Dashboard-QA-Bug-Fix-Proposal.html': 'MSME-Outlet-Dashboard-QA-Bug-Fix-Proposal.html',
    },
    'qa': {
        'MSME-Outlet-Dashboard-UI-Test-Report.html': 'MSME-Outlet-Dashboard-UI-Test-Report.html',
    },
}
MSME_PDFS = {
    'audit': ('msme-audit-2026-11-30.pdf', 'MSME-Outlet-Audit-All-Sections-Expanded.pdf'),
    'proposal': ('msme-proposal-2026-11-30.pdf', 'MSME-Outlet-Remediation-Proposal.pdf'),
}
MSME_TRACKABLE_PAGES = {
    'hub', 'audit', 'proposal', 'qa', 'proposal-fix', 'audit-document', 'proposal-document',
    'audit-pdf', 'proposal-pdf',
}


def init_msme_views_db():
    global MSME_DB_PATH
    candidates = [MSME_DB_PATH]
    if MSME_DB_PATH != '/tmp/msme_views.db':
        candidates.append('/tmp/msme_views.db')
    schema = '''
        CREATE TABLE IF NOT EXISTS msme_views (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            page TEXT NOT NULL,
            event_type TEXT NOT NULL,
            path TEXT NOT NULL,
            ip TEXT NOT NULL,
            browser TEXT NOT NULL,
            platform TEXT NOT NULL,
            device TEXT NOT NULL,
            user_agent TEXT NOT NULL,
            referrer TEXT NOT NULL
        )
    '''
    for db_path in candidates:
        conn = None
        try:
            os.makedirs(os.path.dirname(db_path), exist_ok=True)
            conn = sqlite3.connect(db_path)
            conn.execute(schema)
            conn.commit()
            MSME_DB_PATH = db_path
            return
        except (OSError, sqlite3.OperationalError):
            continue
        finally:
            if conn is not None:
                conn.close()
    raise RuntimeError('Unable to initialise MSME views database')


def client_ip():
    forwarded = request.headers.get('X-Forwarded-For', '')
    if forwarded:
        return forwarded.split(',')[0].strip()
    return request.headers.get('X-Real-IP') or request.remote_addr or 'unknown'


def parse_user_agent(user_agent):
    ua = (user_agent or '').lower()
    browser = 'Unknown'
    if 'edg/' in ua or 'edga/' in ua:
        browser = 'Edge'
    elif 'opr/' in ua or 'opera' in ua:
        browser = 'Opera'
    elif 'firefox/' in ua:
        browser = 'Firefox'
    elif 'chrome/' in ua or 'crios/' in ua:
        browser = 'Chrome'
    elif 'safari/' in ua:
        browser = 'Safari'

    platform = 'Unknown'
    if 'iphone' in ua or 'ipad' in ua or 'ipod' in ua:
        platform = 'iOS'
    elif 'android' in ua:
        platform = 'Android'
    elif 'windows' in ua:
        platform = 'Windows'
    elif 'mac os x' in ua or 'macintosh' in ua:
        platform = 'macOS'
    elif 'linux' in ua:
        platform = 'Linux'

    device = 'Desktop'
    if 'ipad' in ua or 'tablet' in ua:
        device = 'Tablet'
    elif 'iphone' in ua or 'ipod' in ua or 'android' in ua or 'mobile' in ua:
        device = 'Mobile'
    return browser, platform, device


def record_msme_view(page, event_type='view', path=None):
    if page not in MSME_TRACKABLE_PAGES:
        return
    user_agent = request.headers.get('User-Agent', '')
    browser, platform, device = parse_user_agent(user_agent)
    conn = sqlite3.connect(MSME_DB_PATH)
    conn.execute(
        '''INSERT INTO msme_views
           (created_at, page, event_type, path, ip, browser, platform, device, user_agent, referrer)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
        (
            datetime.now(timezone.utc).isoformat(),
            page,
            event_type,
            path or request.path,
            client_ip(),
            browser,
            platform,
            device,
            user_agent,
            request.headers.get('Referer', '') or request.referrer or '',
        ),
    )
    conn.commit()
    conn.close()


def msme_admin_authorized():
    return bool(MSME_ADMIN_TOKEN) and session.get('msme_admin') is True


def msme_stats():
    conn = sqlite3.connect(MSME_DB_PATH)
    conn.row_factory = sqlite3.Row
    cutoff = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()

    def group_counts(column):
        rows = conn.execute(
            f'SELECT {column} AS label, COUNT(*) AS total FROM msme_views GROUP BY {column} ORDER BY total DESC, label ASC'
        ).fetchall()
        return [dict(row) for row in rows]

    stats = {
        'total': conn.execute('SELECT COUNT(*) FROM msme_views').fetchone()[0],
        'unique_ips': conn.execute('SELECT COUNT(DISTINCT ip) FROM msme_views').fetchone()[0],
        'last_24h': conn.execute('SELECT COUNT(*) FROM msme_views WHERE created_at >= ?', (cutoff,)).fetchone()[0],
        'by_page': group_counts('page'),
        'by_event': group_counts('event_type'),
        'by_browser': group_counts('browser'),
        'by_device': group_counts('device'),
        'by_platform': group_counts('platform'),
        'recent': [dict(row) for row in conn.execute('SELECT * FROM msme_views ORDER BY id DESC LIMIT 100').fetchall()],
    }
    conn.close()
    return stats


init_msme_views_db()


@app.route('/')
def index():
    projects = load_projects()
    featured_projects = [project for project in projects if project.get('featured')]
    blogs = load_blogs()
    featured_blogs = [blog for blog in blogs if blog.get('featured')] or blogs
    featured_blogs = featured_blogs[:3]
    return render_template('index.html', current_page='home', featured_projects=featured_projects, featured_blogs=featured_blogs)


@app.route('/about/')
def about():
    return render_template('about.html', current_page='about', experiences=load_experiences())


@app.route('/contact/')
def contact():
    return render_template('contact.html', current_page='contact')


@app.route('/work/')
def work():
    return render_template('portfolio.html', current_page='work', projects=load_projects())


@app.route('/project/msme')
@app.route('/project/msme/')
def project_msme_redirect():
    return redirect(url_for('msme_hub'), code=301)


@app.route('/project/<slug>/')
def project_detail(slug):
    project = load_project_by_slug(slug)
    if not project:
        abort(404)
    all_projects = load_projects()
    return render_template('portfolio-single.html', current_page='work', project=project, all_projects=all_projects)


@app.route('/blogs/')
def blogs():
    return render_template('blog.html', current_page='blogs', blogs=load_blogs())


@app.route('/blog/<slug>/')
def blog_detail(slug):
    blog = load_blog_by_slug(slug)
    if not blog:
        abort(404)
    return render_template('blog-single.html', current_page='blogs', blog=blog)


@app.after_request
def msme_noindex_headers(response):
    response.headers['X-Robots-Tag'] = 'noindex, nofollow, noarchive, nosnippet'
    return response


@app.route('/robots.txt')
def robots_txt():
    return Response(
        'User-agent: *\nDisallow: /\n',
        mimetype='text/plain',
    )


@app.route('/projects/vanco-beauty/')
def vanco_timeline():
    return render_template('vanco/timeline.html', current_page='timeline')


@app.route('/projects/vanco-beauty/discovery/')
def vanco_discovery():
    return render_template('vanco/discovery.html', current_page='discovery')


@app.route('/projects/vanco-beauty/brief/')
def vanco_brief():
    return render_template('vanco/brief.html', current_page='brief')


@app.route('/projects/vanco-beauty/services/')
def vanco_services():
    return render_template('vanco/services.html', current_page='services')


@app.route('/projects/vanco-beauty/proposal/')
def vanco_proposal():
    return render_template('vanco/proposal.html', current_page='proposal')


@app.route('/projects/vanco-beauty/payments/')
def vanco_payments():
    return render_template('vanco/payments.html', current_page='payments')


@app.route('/projects/vanco-beauty/preview/')
@app.route('/projects/vanco-beauty/preview/<path:filename>')
def vanco_preview(filename='index.html'):
    return send_from_directory(VANCO_DRAFT_DIR, filename)


@app.route('/projects/vanco-beauty/files/<filename>')
def vanco_file(filename):
    allowed = {
        'proposal.pdf': 'vanco-beauty-final-proposal.pdf',
        'service-pricing-01.jpg': 'service-pricing-01.jpg',
        'service-pricing-02.jpg': 'service-pricing-02.jpg',
    }
    if filename not in allowed:
        abort(404)
    return send_from_directory(
        VANCO_MATERIAL_DIR,
        allowed[filename],
        as_attachment=request.args.get('download') == '1',
        download_name=allowed[filename],
    )


@app.route('/projects/msme/')
def msme_hub():
    record_msme_view('hub', 'view', request.path)
    return render_template('msme/hub.html', current_page='work')


@app.route('/projects/msme/audit/')
def msme_audit():
    record_msme_view('audit', 'view', request.path)
    return render_template('msme/audit.html', current_page='work')


@app.route('/projects/msme/proposal/')
def msme_proposal():
    record_msme_view('proposal', 'view', request.path)
    return render_template('msme/proposal.html', current_page='work')


@app.route('/projects/msme/qa/')
def msme_qa():
    return serve_msme_document('qa', 'MSME-Outlet-Dashboard-UI-Test-Report.html', 'qa')


@app.route('/projects/msme/proposal/fix-plan/')
def msme_proposal_fix_plan():
    return serve_msme_document('proposal', 'MSME-Outlet-Dashboard-QA-Bug-Fix-Proposal.html', 'proposal-fix')


def serve_msme_document(folder, filename, page):
    if filename not in MSME_DOCUMENTS.get(folder, {}):
        abort(404)
    download = request.args.get('download') == '1'
    record_msme_view(page, 'download' if download else 'view', request.path)
    mimetype = 'text/markdown' if filename.endswith('.md') else 'text/html'
    return send_from_directory(
        MSME_DOC_DIR,
        filename,
        as_attachment=download,
        download_name=MSME_DOCUMENTS[folder][filename],
        mimetype=mimetype,
    )


@app.route('/projects/static/<path:filename>')
def msme_static(filename):
    return send_from_directory(app.static_folder, filename)


def serve_msme_pdf(document):
    filename, download_name = MSME_PDFS[document]
    record_msme_view(f'{document}-pdf', 'download', request.path)
    return send_from_directory(
        os.path.join(app.static_folder, 'assets', 'files'),
        filename,
        as_attachment=True,
        download_name=download_name,
        mimetype='application/pdf',
    )


@app.route('/projects/msme/audit/download-pdf/')
def msme_audit_pdf():
    return serve_msme_pdf('audit')


@app.route('/projects/msme/proposal/download-pdf/')
def msme_proposal_pdf():
    return serve_msme_pdf('proposal')


@app.route('/projects/msme/audit/<path:filename>')
def msme_audit_document(filename):
    return serve_msme_document('audit', filename, 'audit-document')


@app.route('/projects/msme/proposal/<path:filename>')
def msme_proposal_document(filename):
    return serve_msme_document('proposal', filename, 'proposal-document')


@app.route('/projects/msme/track', methods=['POST'])
def msme_track():
    payload = request.get_json(silent=True) or {}
    page = payload.get('page')
    if page not in {'hub', 'audit', 'proposal', 'qa', 'proposal-fix'}:
        return '', 204
    record_msme_view(page, payload.get('event_type', 'view'), payload.get('path') or request.referrer or request.path)
    return '', 204


@app.route('/projects/msme/admin/', methods=['GET', 'POST'])
def msme_admin():
    error = None
    if request.method == 'POST':
        token = request.form.get('token', '')
        if MSME_ADMIN_TOKEN and secrets.compare_digest(token, MSME_ADMIN_TOKEN):
            session['msme_admin'] = True
            return redirect(url_for('msme_admin'))
        error = 'That access code is not correct.'
    if request.args.get('logout') == '1':
        session.pop('msme_admin', None)
        return redirect(url_for('msme_admin'))

    if not msme_admin_authorized():
        return render_template(
            'msme/admin_login.html',
            error=error,
            token_configured=bool(MSME_ADMIN_TOKEN),
        )
    return render_template('msme/admin.html', stats=msme_stats())


@app.route('/projects/msme/admin/export/')
def msme_admin_export():
    if not msme_admin_authorized():
        abort(403)
    conn = sqlite3.connect(MSME_DB_PATH)
    conn.row_factory = sqlite3.Row
    rows = conn.execute('SELECT * FROM msme_views ORDER BY id DESC').fetchall()
    conn.close()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['id', 'created_at', 'page', 'event_type', 'path', 'ip', 'browser', 'platform', 'device', 'referrer', 'user_agent'])
    for row in rows:
        writer.writerow([row[key] for key in ('id', 'created_at', 'page', 'event_type', 'path', 'ip', 'browser', 'platform', 'device', 'referrer', 'user_agent')])
    return Response(
        output.getvalue(),
        mimetype='text/csv',
        headers={'Content-Disposition': 'attachment; filename=msme-portfolio-views.csv'},
    )


@app.route('/submit-form', methods=['POST'])
def submit_form():
    try:
        form_data = {
            'name': request.form.get('name'),
            'email': request.form.get('email'),
            'phone': request.form.get('phone'),
            'company_name': request.form.get('company-name'),
            'website': request.form.get('website'),
            'interest': request.form.get('options-base'),
            'budget_range': request.form.get('budget-options'),
            'exact_budget': request.form.get('budget'),
            'timeline': request.form.get('timeline'),
            'message': request.form.get('message'),
        }

        if os.path.exists(DATA_FILE) and os.path.getsize(DATA_FILE) > 0:
            with open(DATA_FILE, 'r', encoding='utf-8') as file:
                data = json.load(file)
        else:
            data = []

        data.append(form_data)

        with open(DATA_FILE, 'w', encoding='utf-8') as file:
            json.dump(data, file, indent=4)

        send_email(form_data)
        return 'Thank you! Your message has been sent.', 200
    except Exception as exc:
        return f'Error: {str(exc)}', 500


def send_email(data):
    sender_email = os.getenv('EMAIL_USER')
    password = os.getenv('EMAIL_PASS')
    receiver_email = 'parthchopra111@gmail.com'

    subject = f"New Inquiry from {data['name']}"
    body = f"""
    New Contact Form Submission:

    Name: {data['name']}
    Email: {data['email']}
    Phone: {data['phone']}
    Company Name: {data['company_name']}
    Website: {data['website']}
    Interested In: {data['interest']}
    Budget Range: {data['budget_range']}
    Exact Budget: {data['exact_budget']}
    Timeline: {data['timeline']}
    Message: {data['message']}
    """

    msg = MIMEMultipart()
    msg['From'] = sender_email
    msg['To'] = receiver_email
    msg['Subject'] = subject
    msg.attach(MIMEText(body, 'plain'))

    with smtplib.SMTP_SSL('smtp.gmail.com', 465) as server:
        server.login(sender_email, password)
        server.send_message(msg)


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
