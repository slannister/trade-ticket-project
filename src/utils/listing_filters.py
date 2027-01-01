"""Translate the listing API's query string into validated database filters."""

from datetime import date, datetime, time


def _positive_int(args, key, default, maximum=2_147_483_647):
    raw = args.get(key)
    if raw is None:
        return default
    if not raw.isascii() or not raw.isdecimal() or len(raw) > 10 or not 1 <= int(raw) <= maximum:
        raise ValueError(f"{key} must be an integer between 1 and {maximum}")
    return int(raw)


def parse_listing_query(args):
    page = _positive_int(args, "page", 1)
    per_page = _positive_int(args, "per_page", 20, maximum=100)
    filters = {key: args.get(key) for key in ("category", "type", "delivery")}
    filters["quantity_min"] = _positive_int(args, "quantity_min", None)

    search = args.get("search", "").strip()
    if len(search) > 200:
        raise ValueError("Search is limited to 200 characters")
    filters["search"] = list(dict.fromkeys(search.split()))
    if len(filters["search"]) > 8:
        raise ValueError("Search is limited to 8 terms")

    for field in ("created", "expires"):
        start, end = f"{field}_start", f"{field}_end"
        for key, boundary in ((start, time.min), (end, time.max)):
            raw = args.get(key)
            if not raw:
                continue
            try:
                day = date.fromisoformat(raw)
                if day.isoformat() != raw:
                    raise ValueError
            except ValueError:
                raise ValueError(f"{key} must be a valid YYYY-MM-DD date") from None
            filters[key] = datetime.combine(day, boundary)
        if start in filters and end in filters and filters[start] > filters[end]:
            raise ValueError(f"{start} must not be later than {end}")
    return filters, page, per_page
