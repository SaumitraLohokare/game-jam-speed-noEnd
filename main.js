function main() {
    const USE_LOCAL_STORAGE = false;

    // --- Tabs ---
    const tabs = document.querySelectorAll('.tab');
    const contents = document.querySelectorAll('.tab-content');

    // Home elements
    const coinCountEl = document.getElementById('coinCount');
    const perClickEl = document.getElementById('perClick');
    const bigBtn = document.getElementById('bigBtn');
    const upgradeListEl = document.getElementById('upgradeList');
    const playerCoinsEl = document.getElementById('playerCoins');
    const portfolioListEl = document.getElementById('portfolioList');

    // Market elements
    const companyListEl = document.getElementById('companyList');
    const chartContainer = document.getElementById('chartContainer');
    const ma30El = document.getElementById('ma30');
    const currentPriceEl = document.getElementById('currentPrice');

    let chartInitialized = false;
    let chart = null;
    let candleSeries = null;

    // --- Tabs switching ---
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            contents.forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(tab.dataset.tab).classList.add('active');

            if (tab.dataset.tab === 'market' && !chartInitialized) {
                initMarketChart();
            }
        });
    });

    // --- Home Clicker ---
    let totalCoins = 0;
    let coinsPerClick = 1;

    const upgrades = [
        { id: 'u1', title: '+5', desc: 'Sets coins per click to 5.', cost: 20, newPerClick: 5, purchased: false },
        { id: 'u2', title: '+10', desc: 'Sets coins per click to 10.', cost: 100, newPerClick: 10, purchased: false },
        { id: 'u3', title: '+50', desc: 'Sets coins per click to 50.', cost: 500, newPerClick: 50, purchased: false },
        { id: 'u4', title: '+100', desc: 'Sets coins per click to 100.', cost: 1000, newPerClick: 100, purchased: false }
    ];

    const portfolio = {}; // { companyName: sharesOwned }

    function fmt(n) { return n.toLocaleString(); }

    function renderUpgrades() {
        upgradeListEl.innerHTML = '';
        upgrades.forEach((u, i) => {
            const card = document.createElement('div');
            card.className = 'upgrade';
            card.id = u.id;

            const info = document.createElement('div');
            info.className = 'info';
            info.innerHTML = `<div class="title">${u.title}</div>
                        <div class="desc">${u.desc}</div>
                        <div class="cost">Cost: ${fmt(u.cost)} coins</div>`;

            const action = document.createElement('div');
            const btn = document.createElement('button');
            btn.id = 'buy_' + i;
            btn.className = 'buy';
            btn.textContent = 'Buy';
            btn.disabled = true;
            btn.addEventListener('click', () => attemptBuy(i));
            action.appendChild(btn);

            card.appendChild(info);
            card.appendChild(action);
            upgradeListEl.appendChild(card);
        });
    }

    function updateUpgradeButtons() {
        upgrades.forEach((u, i) => {
            const btn = document.getElementById('buy_' + i);
            if (!btn) return;
            if (u.purchased) {
                btn.disabled = true;
                btn.className = 'purchased';
                btn.textContent = 'Bought';
            } else {
                btn.disabled = totalCoins < u.cost;
                btn.className = 'buy';
                btn.textContent = 'Buy';
            }
        });
    }

    function attemptBuy(i) {
        const u = upgrades[i];
        if (!u || u.purchased || totalCoins < u.cost) return;
        totalCoins -= u.cost;
        coinsPerClick = u.newPerClick;
        u.purchased = true;
        refreshUI();
    }

    function refreshUI() {
        coinCountEl.textContent = fmt(totalCoins);
        perClickEl.textContent = coinsPerClick;
        bigBtn.textContent = '+' + coinsPerClick;
        updateUpgradeButtons();
        updatePortfolio(); // update portfolio display
        if (playerCoinsEl) {
            playerCoinsEl.textContent = fmt(totalCoins);
        }
    }

    bigBtn.addEventListener('click', () => { totalCoins += coinsPerClick; refreshUI(); });
    bigBtn.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            totalCoins += coinsPerClick;
            refreshUI();
        }
    });

    // --- Market ---
    const companies = [
        { name: 'TechCorp', price: 120 },
        { name: 'HealthInc', price: 85 },
        { name: 'FinBank', price: 42 },
        { name: 'EnergyCo', price: 68 },
        { name: 'RetailMart', price: 33 },
    ];

    let selectedCompanyIndex = 0;
    const candles = {};
    companies.forEach(c => candles[c.name] = []);

    function renderCompanies() {
        companyListEl.innerHTML = '';
        companies.forEach((c, i) => {
            const div = document.createElement('div');
            div.className = 'company';
            if (i === selectedCompanyIndex) div.classList.add('active');

            div.innerHTML = `
                <span class="name">${c.name}</span>
                <span class="price">$${c.price.toFixed(2)}</span>
                <button class="buy-btn enabled">Buy</button>
            `;

            // Buy stock
            div.querySelector('button').addEventListener('click', (e) => {
                e.stopPropagation();
                buyStock(c.name);
            });

            div.addEventListener('click', () => selectCompany(i));
            companyListEl.appendChild(div);
        });
    }

    function selectCompany(i) {
        selectedCompanyIndex = i;
        renderCompanies();
        if (chartInitialized) updateChart();
        updateChartInfo();
    }

    function buyStock(name) {
        const company = companies.find(c => c.name === name);
        const series = candles[name];
        const lastCandle = series[series.length - 1];
        const price = lastCandle ? lastCandle.close : company.price;
        if (totalCoins >= price) {
            totalCoins -= price;
            portfolio[name] = (portfolio[name] || 0) + 1;
            refreshUI();
        }
    }

    function sellStock(name) {
        if (!portfolio[name] || portfolio[name] <= 0) return;
        const company = companies.find(c => c.name === name);
        const series = candles[name];
        const lastCandle = series[series.length - 1];
        const price = lastCandle ? lastCandle.close : company.price;
        totalCoins += price;
        portfolio[name] -= 1;
        if (portfolio[name] <= 0) delete portfolio[name];
        refreshUI();
    }

    function updatePortfolio() {
        portfolioListEl.innerHTML = '';
        let totalPortfolioValue = 0;

        for (let name in portfolio) {
            const amount = portfolio[name];
            if (amount <= 0) continue;

            const company = companies.find(c => c.name === name);
            const series = candles[name];
            const lastCandle = series[series.length - 1];
            const currentPrice = lastCandle ? lastCandle.close : company.price;
            const netWorth = amount * currentPrice;
            totalPortfolioValue += netWorth;

            const div = document.createElement('div');
            div.className = 'portfolio-item';
            div.innerHTML = `
                <span class="stock-name">${name}</span>
                <span class="stock-amount">${amount} × $${currentPrice.toFixed(2)}</span>
                <span class="stock-networth">$${netWorth.toFixed(2)}</span>
                <button class="sell-btn enabled">Sell</button>
            `;

            div.querySelector('button').addEventListener('click', () => sellStock(name));
            portfolioListEl.appendChild(div);
        }

        const totalDiv = document.createElement('div');
        totalDiv.className = 'portfolio-total';
        totalDiv.innerHTML = `<strong>Total Portfolio Value: $${totalPortfolioValue.toFixed(2)}</strong>`;
        portfolioListEl.prepend(totalDiv);
    }

    // --- Chart initialization ---
    function initMarketChart() {
        if (!chartContainer) return;
        chartInitialized = true;

        chart = LightweightCharts.createChart(chartContainer, {
            width: chartContainer.clientWidth,
            height: chartContainer.clientHeight,
            layout: { background: { color: '#0c1a2b' }, textColor: '#e6eef8' },
            grid: { vertLines: { color: 'rgba(255,255,255,0.05)' }, horzLines: { color: 'rgba(255,255,255,0.05)' } },
            crosshair: {
                mode: LightweightCharts.CrosshairMode.Normal,
                vertLine: { color: 'rgba(255,255,255,0.15)', style: LightweightCharts.LineStyle.Dotted },
                horzLine: { color: 'rgba(255,255,255,0.15)', style: LightweightCharts.LineStyle.Dotted }
            },
            rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
            leftPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
            timeScale: { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true }
        });

        candleSeries = chart.addCandlestickSeries({
            upColor: '#4caf50',
            downColor: '#f44336',
            borderUpColor: '#4caf50',
            borderDownColor: '#f44336',
            wickUpColor: '#4caf50',
            wickDownColor: '#f44336'
        });

        updateChart();
        window.addEventListener('resize', () => chart.resize(chartContainer.clientWidth, chartContainer.clientHeight));
    }

    function generateCandle(prevClose) {
        const open = prevClose;
        const close = open + (Math.random() - 0.5) * 5;
        const high = Math.max(open, close) + Math.random() * 2;
        const low = Math.min(open, close) - Math.random() * 2;
        return { time: Math.floor(Date.now() / 1000), open, high, low, close };
    }

    function updateChart() {
        if (!candleSeries) return;
        const currentCompany = companies[selectedCompanyIndex].name;
        const seriesData = candles[currentCompany] || [];
        candleSeries.setData(seriesData);

        // Update price display in market left panel
        const divs = companyListEl.querySelectorAll('.company');
        divs.forEach((div, i) => {
            const name = companies[i].name;
            const lastCandle = candles[name].slice(-1)[0];
            const price = lastCandle ? lastCandle.close : companies[i].price;
            div.querySelector('.price').textContent = `$${price.toFixed(2)}`;
        });
    }

    function calculateMA(companyName, days) {
        const series = candles[companyName] || [];
        const count = Math.min(days, series.length);
        if (count === 0) return 0;
        const sum = series.slice(-count).reduce((acc, c) => acc + c.close, 0);
        return (sum / count).toFixed(2);
    }

    function updateChartInfo() {
        const company = companies[selectedCompanyIndex].name;
        const series = candles[company] || [];
        const lastCandle = series[series.length - 1];
        const prevCandle = series[series.length - 2];

        ma30El.textContent = calculateMA(company, 30);
        document.getElementById('ma7').textContent = calculateMA(company, 7);
        currentPriceEl.textContent = lastCandle ? lastCandle.close.toFixed(2) : '-';
    }

    // --- Update candles & info panel every 5 seconds ---
    setInterval(() => {
        companies.forEach(c => {
            const prev = (candles[c.name].length ? candles[c.name][candles[c.name].length - 1].close : c.price);
            const newCandle = generateCandle(prev);
            candles[c.name].push(newCandle);
            if (candles[c.name].length > 100) candles[c.name].shift();
        });
        if (chartInitialized) {
            updateChart();
            updateChartInfo();
            updatePortfolio();
        }
    }, 5000);

    // Initial render
    renderUpgrades();
    refreshUI();
    renderCompanies();

    const activeTab = document.querySelector('.tab.active');
    if (activeTab && activeTab.dataset.tab === 'market') initMarketChart();
}

window.onload = main;
