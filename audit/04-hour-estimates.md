# MSME Outlet — Task Hour Estimates

**Date:** 29 November 2026  
**Use:** Working estimate for choosing a scope and preparing a fee proposal. Fees are not included here and are to be confirmed after the option is selected.

## Assumptions

- One engineer doing the work.
- A usable staging copy is available before work starts.
- Client decisions, licence purchases and waiting time are not included.
- Production changes happen only after staging checks pass.
- Estimates are delivery estimates, not a fixed quote.

## Option A — Must-fix sprint

**Total: 23 hours**

| Task | Hours |
|---|---:|
| Fresh safety backup with a verified restore point | 3 |
| Secure or remove the custom login path | 2 |
| Block anonymous wholesale user changes | 2 |
| Protect the order certificate upload | 3 |
| Remove customer name and email from web links | 2 |
| Fix India shipping state codes and rebuild shipping methods | 5 |
| Repair the two broken published pages | 2 |
| Re-test cart-to-order for guest and logged-in customers | 4 |

## Option B — Full stabilisation

**Total: 52 hours** (23 hours from Option A + 29 hours extra)

| Task | Hours |
|---|---:|
| Everything in Option A | 23 |
| Decide whether the finance layer is built or removed | 2 |
| Confirm vendor staff permissions | 2 |
| Fix the vendor store link | 2 |
| Clean up hardcoded localhost redirects and duplicate status snippets | 3 |
| Stage and test WooCommerce, Dokan and Elementor upgrades | 8 |
| Review cron debt, stale claims and large tables | 2 |
| Clear browser console errors | 2 |
| Re-run the full 368-screen role suite and provide a handover note | 8 |

## Option C — Care plan

**Total: 10 hours per month**

| Task | Hours |
|---|---:|
| Monthly monitoring | 3 |
| Monthly update window | 3 |
| Monthly health checks | 2 |
| Agreed response time allowance for new issues | 2 |
| Starts after Option A or Option B | 0 |

## Next step

Select Option A or B, then discuss the fee and start date. Option C can be added after Option A or B if ongoing cover is needed.
