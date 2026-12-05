// USFrameTeam 全站交互：主题切换、顶栏状态、产品下拉菜单、移动端菜单、新闻筛选、滚动入场
// 脚本放在 </body> 前加载，执行时 DOM 已就绪。
(function () {
    'use strict';

    var root = document.documentElement;
    var STORAGE_KEY = 'theme';
    // 与 chrome.css 中移动端断点（max-width: 860px）保持一致
    var DESKTOP_QUERY = '(min-width: 861px)';

    /* ---------- 主题切换 ---------- */
    function currentTheme() {
        return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }

    function applyTheme(theme) {
        var label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
        root.setAttribute('data-theme', theme);
        document.querySelectorAll('.theme-toggle').forEach(function (button) {
            button.setAttribute('aria-label', label);
            button.setAttribute('title', label);
        });
        document.querySelectorAll('[data-theme-label]').forEach(function (text) {
            text.textContent = label;
        });
    }

    function toggleTheme() {
        var next = currentTheme() === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        try {
            localStorage.setItem(STORAGE_KEY, next);
        } catch (e) {
            // 隐私模式等场景下 localStorage 不可用：仅本次访问生效
        }
    }

    document.querySelectorAll('.theme-toggle').forEach(function (button) {
        button.addEventListener('click', toggleTheme);
    });
    applyTheme(currentTheme());

    // 媒体查询监听：旧版 Safari 只支持 addListener
    function onMediaChange(query, handler) {
        if (query.addEventListener) {
            query.addEventListener('change', handler);
        } else if (query.addListener) {
            query.addListener(handler);
        }
    }

    // 未手动选择过主题时，跟随系统深浅色变化
    onMediaChange(window.matchMedia('(prefers-color-scheme: dark)'), function (event) {
        var saved = null;
        try {
            saved = localStorage.getItem(STORAGE_KEY);
        } catch (e) {
            saved = STORAGE_KEY;
        }
        if (saved === null) {
            applyTheme(event.matches ? 'dark' : 'light');
        }
    });

    /* ---------- 顶栏：滚动后显示毛玻璃底 ---------- */
    var header = document.querySelector('.header');
    var scrollQueued = false;

    function syncHeader() {
        scrollQueued = false;
        header.classList.toggle('is-scrolled', window.scrollY > 8);
    }

    window.addEventListener('scroll', function () {
        if (!scrollQueued) {
            scrollQueued = true;
            window.requestAnimationFrame(syncHeader);
        }
    }, { passive: true });
    syncHeader();

    /* ---------- "产品" 下拉菜单 ---------- */
    var dropdown = document.querySelector('.nav-dropdown');
    var dropdownToggle = dropdown ? dropdown.querySelector('.nav-dropdown-toggle') : null;

    function setDropdown(open) {
        if (!dropdown) {
            return;
        }
        dropdown.classList.toggle('is-open', open);
        dropdownToggle.setAttribute('aria-expanded', String(open));
    }

    if (dropdown) {
        dropdownToggle.addEventListener('click', function () {
            setDropdown(!dropdown.classList.contains('is-open'));
        });

        // 点击菜单以外、或焦点移出菜单时收起
        document.addEventListener('click', function (event) {
            if (!dropdown.contains(event.target)) {
                setDropdown(false);
            }
        });
        dropdown.addEventListener('focusout', function (event) {
            if (!dropdown.contains(event.relatedTarget)) {
                setDropdown(false);
            }
        });
    }

    /* ---------- 移动端菜单 ---------- */
    var menu = document.getElementById('mobile-menu');
    var menuToggle = document.querySelector('.mobile-menu-toggle');

    // 菜单展开期间，页头和菜单以外的内容不可聚焦，Tab 不会跑到被遮挡的页面里
    function setPageInert(inert) {
        Array.prototype.forEach.call(document.body.children, function (element) {
            // 不支持 inert 的浏览器跳过
            if (element === menu || element === header || element.inert === undefined) {
                return;
            }
            element.inert = inert;
        });
    }

    function setMenu(open) {
        menu.classList.toggle('is-open', open);
        menuToggle.classList.toggle('is-open', open);
        menuToggle.setAttribute('aria-expanded', String(open));
        menuToggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
        document.body.classList.toggle('menu-open', open);
        setPageInert(open);
    }

    menuToggle.addEventListener('click', function () {
        setMenu(!menu.classList.contains('is-open'));
    });

    // 点击任意链接后收起菜单
    menu.addEventListener('click', function (event) {
        if (event.target.closest('a')) {
            setMenu(false);
        }
    });

    // Esc 关闭下拉菜单 / 移动端菜单
    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape') {
            return;
        }
        if (dropdown && dropdown.classList.contains('is-open')) {
            setDropdown(false);
            dropdownToggle.focus();
        } else if (menu.classList.contains('is-open')) {
            setMenu(false);
            menuToggle.focus();
        }
    });

    // 切回桌面宽度时收起菜单，避免页面一直被锁定滚动
    onMediaChange(window.matchMedia(DESKTOP_QUERY), function (event) {
        if (event.matches) {
            setMenu(false);
        }
    });

    /* ---------- 新闻分类筛选 ---------- */
    var newsFilter = document.querySelector('[data-news-filter]');

    if (newsFilter) {
        var chips = newsFilter.querySelectorAll('[data-category]');
        var newsItems = document.querySelectorAll('[data-news-category]');
        var emptyTip = document.querySelector('[data-news-empty]');

        newsFilter.addEventListener('click', function (event) {
            var chip = event.target.closest('[data-category]');
            if (!chip) {
                return;
            }
            var category = chip.getAttribute('data-category');
            var shown = 0;

            chips.forEach(function (item) {
                var active = item === chip;
                item.classList.toggle('is-active', active);
                item.setAttribute('aria-pressed', String(active));
            });

            newsItems.forEach(function (item) {
                var match = category === 'all' || item.getAttribute('data-news-category') === category;
                item.hidden = !match;
                if (match) {
                    shown++;
                }
            });

            if (emptyTip) {
                emptyTip.hidden = shown > 0;
            }
        });
    }

    /* ---------- 滚动入场 ---------- */
    var revealItems = document.querySelectorAll('.reveal');
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (revealItems.length && 'IntersectionObserver' in window && !reduceMotion.matches) {
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

        root.classList.add('reveal-ready');
        revealItems.forEach(function (item) {
            observer.observe(item);
        });
    }
})();
