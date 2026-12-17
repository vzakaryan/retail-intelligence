"""Closed transformation vocabulary. No executable expressions in profiles."""

import json
from decimal import Decimal, Inexact, InvalidOperation, localcontext
from itertools import groupby


def numeric(value, rule, row, get):
    with localcontext() as ctx:
        ctx.prec = 64
        ctx.traps[Inexact] = True

        def parse(v):
            s = str(v)
            return Decimal(s.replace(",", ".") if rule.decimal_comma else s)

        try:
            number = parse(value)
            if rule.factor is not None:
                number *= rule.factor
            if rule.multiply_by:
                number *= parse(get(row, rule.multiply_by))
            if rule.subtract:
                number -= parse(get(row, rule.subtract))
            return number
        except ArithmeticError:
            raise InvalidOperation from None


def decode(row, fields):
    for field in fields:
        value = row[field]
        if isinstance(value, (bytes, str)):
            value = json.loads(value, parse_float=Decimal)
        if not isinstance(value, (dict, list)):
            raise ValueError("invalid JSON column")
        row[field] = value
    return row


def transform_rows(entity, rows):
    if entity.json_fields:
        rows = (decode(r, entity.json_fields) for r in rows)
    if not entity.group_by:
        yield from rows
        return

    def key(row):
        return tuple(row[field] for field in entity.group_by)

    for _, group in groupby(rows, key):
        first = next(group)
        lines = [first]
        for row in group:
            if any(row[k] != first[k] for k in entity.consistent):
                raise ValueError("inconsistent document headers")
            lines.append(row)
        yield {**first, entity.items.section: lines}
