"""Uses the built website like a visitor, without a server.
Run: npx vite build --base=./ && python3 tests/browser_flows.py   (needs Python playwright and Chrome)"""
import functools, http.server, os, re, sys, threading, traceback
from playwright.sync_api import sync_playwright, expect
expect.set_options(timeout=8000)
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dist')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = os.environ.get('SITE_URL') or f'http://127.0.0.1:{srv.server_port}/'  # SITE_URL: test the site of the real server
errors = []
LOGINS = ['kruthikpranavtr', 'ADM-CMP-0004', 'ADM-CMP-0002', 'ADM-CMP-0001', 'ADM-CMP-0005', 'ADM-CMP-0003', 'PRIYA-CS-001', 'RAMESH-CS-001', 'ARUN-CS-2026-001', 'ARUN-FRONTDESK-001', 'PRIYA-HOUSEKEEPING-001', 'MGR-TECH-01', 'STF-001', 'usr-client-001']
PAGES = 'dashboard platform-dashboard department-dashboard staff-dashboard user-dashboard college-dashboard sales invoices inventory suppliers projects appointments tasks automation expenses finance users employees students departments attendance analytics ai-assistant knowledge-base agent-activity notifications reports settings profile academic subjects exams results notices rooms front-desk housekeeping'.split()

def page(b, width=1280):
    pg = b.new_context(viewport={'width': width, 'height': 900}, accept_downloads=True).new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)[:300]))
    pg.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.goto(URL); return pg
def go(pg, name): pg.evaluate("h => { location.hash = '#/' + h }", name)
def login(pg, user, password='admin'):
    go(pg, 'login'); pg.locator('form input[type=text]').fill(user); pg.locator('form input[type=password]').fill(password)
    pg.get_by_role('button', name='Sign In to Workspace').click(); expect(pg.locator('header').first).to_be_visible()
def shop(b): pg = page(b); pg.get_by_role('button', name='Launch ABC Retail Demo').click(); expect(pg.get_by_role('heading', name='ABC Retail Store')).to_be_visible(); return pg
def saved(pg, key): return pg.evaluate("k => JSON.parse(localStorage.getItem('smartora_' + k))", key)
def product(pg, name): return next(p for p in saved(pg, 'products') if p['name'].startswith(name))

def test_every_page_of_every_account(b):
    bad = []
    for width in (375, 1280):
        pg = page(b, width)
        for user in LOGINS:
            login(pg, user)
            for name in PAGES:
                go(pg, name); pg.wait_for_timeout(60)
                text, wide = pg.evaluate('[document.body.innerText, document.documentElement.scrollWidth - innerWidth]')
                assert not re.search(r'\bundefined\b|\bNaN\b|\[object', text), (user, name, text[:200])
                assert 'could not open' not in text and len(text) > 200, (user, name)
                if wide > 1: bad.append((user, name, width, wide))
        pg.context.close()
    assert not bad, bad

def test_sale_takes_stock_and_rules_react(b):
    pg = shop(b); go(pg, 'sales'); rice = product(pg, 'India Gate')
    pg.get_by_role('button', name='New sale').click(); pg.get_by_label('Customer').fill('Priya Nambiar'); pg.get_by_label('Add a product').select_option(rice['id'])
    pg.get_by_label('Quantity of').fill('999'); pg.get_by_role('button', name='Save sale').click(); expect(pg.get_by_role('alert')).to_contain_text(f"Only {rice['stock']} of")
    n = rice['stock'] - rice['minStock']; pg.get_by_label('Quantity of').fill(str(n)); expect(pg.get_by_test_id('sale-total')).to_have_text(f"₹{n * rice['price']:,}")
    pg.get_by_role('button', name='Save sale').click(); expect(pg.get_by_text('The stock is updated')).to_be_visible()
    assert product(pg, 'India Gate')['stock'] == rice['minStock'] and product(pg, 'India Gate')['status'] == 'Low Stock'
    sale = saved(pg, 'sales')[0]; assert sale['amount'] == n * rice['price'] and sale['orgId'] == 'org-004'
    buyer = next(c for c in saved(pg, 'customers') if c['name'] == 'Priya Nambiar'); assert buyer['totalSpent'] == 36800 + sale['amount'] and buyer['orders'] == 15
    go(pg, 'tasks'); expect(pg.get_by_text('Restock India Gate').first).to_be_visible()
    go(pg, 'notifications'); expect(pg.get_by_text('Low stock: India Gate').first).to_be_visible()
    # cancelling gives the stock back
    go(pg, 'sales'); pg.locator('tr', has_text=sale['id']).get_by_role('button', name='Cancel').click(); assert product(pg, 'India Gate')['stock'] == rice['stock']
    pg.reload(); expect(pg.locator('tr', has_text=sale['id']).get_by_text('Cancelled')).to_be_visible(); pg.context.close()

def test_invoice_expense_stock_task_attendance(b):
    pg = shop(b); go(pg, 'invoices'); expect(pg.get_by_placeholder('Search invoice or client...')).to_be_visible(); pg.get_by_role('button', name='Create Invoice').first.click(); d = pg.locator('[role=dialog]').last
    d.get_by_placeholder('e.g. Apex Tech Solutions').fill('Test Buyer'); d.get_by_placeholder('Product or Service Description').first.fill('Gift box'); d.get_by_placeholder('Qty').first.fill('2'); d.get_by_placeholder('Unit Price').first.fill('500'); d.locator('button[type=submit]').click()
    pg.wait_for_timeout(300); inv = saved(pg, 'invoices')[0]; year = pg.evaluate('new Date().getFullYear()'); assert (inv['customer'], inv['subtotal'], inv['tax'], inv['total']) == ('Test Buyer', 1000, 180, 1180), inv
    assert re.fullmatch(rf'INV-{year}-\d{{3}}', inv['invoiceNumber']) and sum(i['invoiceNumber'] == inv['invoiceNumber'] and i['orgId'] == 'org-004' for i in saved(pg, 'invoices')) == 1
    go(pg, 'expenses'); pg.get_by_role('button', name='Add Expense Voucher').click(); d = pg.locator('[role=dialog]').last; d.locator('input[type=text]').first.fill('New freezer'); d.locator('input[type=number]').first.fill('25000'); pg.get_by_role('button', name='Record Voucher').click()
    expect(pg.get_by_text('New freezer').first).to_be_visible(); assert saved(pg, 'notifications')[0]['title'] == 'Big expense'
    go(pg, 'inventory'); pg.get_by_role('button', name='Add Product').first.click(); d = pg.locator('[role=dialog]').last; d.locator('input[type=text], input:not([type])').first.fill('Green tea 100g'); n = d.locator('input[type=number]'); n.nth(0).fill('2'); n.nth(1).fill('5'); n.nth(2).fill('120'); d.get_by_role('button', name='Save Product').click()
    expect(pg.get_by_text('Green tea 100g').first).to_be_visible(); assert product(pg, 'Green tea')['status'] == 'Low Stock'
    go(pg, 'attendance'); pg.get_by_role('button', name='Mark', exact=True).click(); pg.get_by_label('Name *').fill('Manoj Pillai'); pg.get_by_label('Status').select_option('Absent'); pg.get_by_role('button', name='Save', exact=True).click()
    a = [r for r in saved(pg, 'attendance') if r['name'] == 'Manoj Pillai' and r['date'] == saved(pg, 'attendance')[0]['date']]; assert len(a) == 1 and a[0]['status'] == 'Absent' and a[0]['department'] == 'Inventory & Stock'
    # nothing of this reaches another business
    login(pg, 'ADM-CMP-0001'); go(pg, 'invoices'); expect(pg.get_by_text('NexaCorp Global').first).to_be_visible(); assert pg.get_by_text('Test Buyer').count() == 0; pg.context.close()

def test_reports_and_assistant(b):
    pg = shop(b); go(pg, 'reports')
    with pg.expect_download() as f: pg.locator('div.rounded-2xl', has=pg.get_by_role('heading', name='Tax Invoices')).last.get_by_role('button', name='Export CSV').click()
    csv = open(f.value.path(), encoding='utf-8-sig').read().splitlines(); assert len(csv) == 21 and 'Apex Tech Solutions' in csv[1] and csv[1].split(',')[-2] == '20325', csv[1]
    go(pg, 'ai-assistant'); box = pg.locator('main textarea, main input[type=text]').last; box.fill('What were our sales this month?'); box.press('Enter')
    expect(pg.get_by_text('ABC Retail Store in the last 30 days').or_(pg.get_by_text('in the last 30 days')).first).to_be_visible()
    before = len(saved(pg, 'tasks')); box.fill('Find low-stock products and create tasks for the inventory team.'); box.press('Enter'); expect(pg.get_by_text('already has an open restock task').first).to_be_visible(); assert len(saved(pg, 'tasks')) == before
    box.fill('Prepare a purchase order draft for low-stock products.'); box.press('Enter'); pg.get_by_role('button', name=re.compile('Approve')).last.click(); go(pg, 'tasks'); expect(pg.get_by_text('Order from').first).to_be_visible(); pg.context.close()

def test_sign_up_works_in_the_browser(b):
    pg = page(b); pg.get_by_role('button', name='Create New Business Workspace').click()
    def account(email):
        pg.get_by_placeholder('e.g. Ramesh Kumar').fill('Meena Selvam'); pg.get_by_placeholder('owner@mybusiness.com').fill(email); pg.get_by_placeholder('Create a strong password').fill('Kadai#2026'); pg.get_by_placeholder('Repeat password').fill('Kadai#2026')
    def next_(n): pg.get_by_role('button', name=f'Continue to Step {n}').click()
    account('meena@example.com'); next_(2); pg.get_by_placeholder('e.g. Royal Supermart').fill('Meena Stores'); pg.get_by_role('heading', name='Retail Shop').click()
    for n in range(3, 8): next_(n)
    pg.get_by_role('button', name='Open my workspace').click(); expect(pg.get_by_role('heading', name='Meena Stores')).to_be_visible()
    for name in PAGES[6:29]:
        go(pg, name); pg.wait_for_timeout(80); text = pg.evaluate('document.body.innerText'); assert not re.search(r'\bundefined\b|\bNaN\b|could not open|Apex Tech|NexaCorp', text), (name, text[:300])
    go(pg, 'sales'); pg.get_by_role('button', name='New sale').click(); pg.get_by_label('What was sold').fill('Vegetables'); pg.get_by_label('Amount').fill('250'); pg.get_by_role('button', name='Save sale').click(); expect(pg.get_by_text('Vegetables').first).to_be_visible()
    go(pg, 'automation'); expect(pg.get_by_text('6 of 6')).to_be_visible()
    login(pg, 'ADM-CMP-0004'); go(pg, 'sales'); assert pg.get_by_text('Vegetables', exact=True).count() == 0
    # sign in again: wrong password, then the right one
    go(pg, 'login'); pg.locator('form input[type=text]').fill('meena@example.com'); pg.locator('form input[type=password]').fill('admin'); pg.get_by_role('button', name='Sign In to Workspace').click(); expect(pg.get_by_text('Invalid').first).to_be_visible()
    login(pg, 'meena@example.com', 'Kadai#2026'); go(pg, 'sales'); expect(pg.get_by_text('Vegetables').first).to_be_visible()
    # an update of the demo records keeps the visitor's own business
    pg.evaluate("localStorage.setItem('smartora_seed_version', '1')"); pg.reload(); expect(pg.get_by_text('Vegetables').first).to_be_visible(); assert len(saved(pg, 'sales')) > 500
    go(pg, 'register'); account('meena@example.com'); next_(2); pg.get_by_placeholder('e.g. Royal Supermart').fill('Again')
    for n in range(3, 8): next_(n)
    pg.get_by_role('button', name='Open my workspace').click(); expect(pg.get_by_text('already an account with this email')).to_be_visible(); pg.context.close()

def test_leave_policy_question_has_an_answer(b):
    pg = shop(b); go(pg, 'ai-assistant'); box = pg.locator('main textarea, main input[type=text]').last
    box.fill('What is our casual leave policy?'); box.press('Enter'); expect(pg.get_by_text('12 days of casual leave').first).to_be_visible(); pg.context.close()
    # a visitor who saw the old demo records gets the new document and a new search index
    pg = shop(b); pg.evaluate("localStorage.setItem('smartora_seed_version', '2'); localStorage.setItem('smartora_knowledge_base_docs', '[]'); localStorage.setItem('smartora_vector_chunks', '[{\"docId\":\"old\"}]')"); pg.reload(); go(pg, 'ai-assistant')
    box = pg.locator('main textarea, main input[type=text]').last; box.fill('What is our casual leave policy?'); box.press('Enter'); expect(pg.get_by_text('12 days of casual leave').first).to_be_visible(); pg.context.close()

def test_demo_businesses_open_their_own_records(b):
    for tab, title in [('Retail Shops', 'ABC Retail Store'), ('Restaurants, Cafes', 'GreenLeaf Restaurant'), ('Companies, IT', 'SMARTORA Tech Solutions'), ('Clinics', 'LifeCare'), ('Educational', 'BrightFuture')]:
        pg = page(b); pg.locator('#industries').get_by_role('button', name=re.compile('^' + tab)).click(); pg.get_by_role('button', name='Open this demo').click(); expect(pg.get_by_role('heading', name=title)).to_be_visible(); pg.context.close()
    pg = shop(b); pg.get_by_title('Switch Active Business Workspace').click(); pg.get_by_role('button', name=re.compile('LifeCare')).click(); expect(pg.get_by_role('heading', name='LifeCare')).to_be_visible(); pg.context.close()

def test_accounts_open_only_their_pages(b):
    pg = page(b); login(pg, 'usr-client-001'); go(pg, 'employees'); pg.wait_for_timeout(200); assert '/mo' not in pg.evaluate('document.body.innerText')
    expect(pg.get_by_role('heading', name='Cloud migration, phase 2')).to_be_visible(); assert 'Zenith' not in pg.evaluate('document.body.innerText')
    login(pg, 'STF-001'); expect(pg.get_by_role('heading', name=re.compile('Rohan'))).to_be_visible(); expect(pg.get_by_text('Write the proposal for Medline')).to_be_visible(); go(pg, 'attendance'); expect(pg.get_by_role('heading', name='My attendance')).to_be_visible(); assert pg.locator('tbody').get_by_text('Priya Sundaram').count() == 0
    login(pg, 'ARUN-FRONTDESK-001'); expect(pg.get_by_text('Front Desk').first).to_be_visible(); login(pg, 'ADM-CMP-0002'); pg.get_by_role('button', name='Rooms').first.click(); expect(pg.get_by_text('101').first).to_be_visible()
    login(pg, 'ADM-CMP-0004'); go(pg, 'customers'); expect(pg.get_by_role('button', name='Add Customer')).to_be_visible(); expect(pg.get_by_text('Apex Tech Solutions').first).to_be_visible(); pg.context.close()

if __name__ == '__main__':
    failed = 0
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
        for name, f in [(n, f) for n, f in list(globals().items()) if n.startswith('test_') and (len(sys.argv) < 2 or sys.argv[1] in n)]:
            errors.clear()
            try: f(b); assert not errors, errors[:3]; print('ok  ', name)
            except Exception: failed += 1; print('FAIL', name); traceback.print_exc(limit=-2)
    sys.exit(failed)
