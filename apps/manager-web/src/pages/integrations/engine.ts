// @ts-nocheck
/**
 * Integrations mock engine — moved unchanged from the standalone page
 * (public/integrations/demo.js, merged from master). Synthetic data only;
 * state lives in memory until the tab is reloaded. Typed in ./types.ts.
 */
const examples={
  "normalized": {
    "profile": {
      "source": {
        "type": "sql",
        "tenant_id": "north",
        "source_id": "erp",
        "interval": 300
      },
      "sales_recorder": "Ticket",
      "minimum_rows": {
        "products": 2,
        "warehouses": 1,
        "receipts": 2,
        "receipt_items": 3,
        "movements": 3
      },
      "entities": {
        "products": {
          "entity": "articles",
          "lookups": [
            {
              "table": "descriptions",
              "local": "label",
              "remote": "id",
              "fields": {
                "display": "title"
              }
            }
          ],
          "mapping": {
            "id": "sku",
            "name": "display"
          }
        },
        "warehouses": {
          "entity": "depots",
          "mapping": {
            "id": "id",
            "name": "title"
          }
        },
        "receipts": {
          "entity": "tickets",
          "mapping": {
            "id": "id",
            "warehouse": "depot",
            "event_time": "opened",
            "posted": "final"
          },
          "items": {
            "table": "details",
            "parent": "ticket",
            "order": "pos",
            "section": "lines",
            "mapping": {
              "product": "sku",
              "quantity": "units",
              "unit_price": {
                "path": "cents",
                "factor": "0.01"
              },
              "amount": {
                "path": "cents",
                "factor": "0.01",
                "multiply_by": "units"
              }
            }
          }
        },
        "movements": {
          "entity": "dispatch",
          "mapping": {
            "id": "id",
            "product": "sku",
            "warehouse": "depot",
            "quantity": {
              "path": "units",
              "factor": -1
            },
            "recorder": "ticket",
            "recorder_type": {
              "constant": "Ticket"
            },
            "direction": {
              "constant": "Expense"
            },
            "posted": {
              "constant": true
            }
          }
        }
      }
    },
    "schema": {
      "descriptions": {
        "id": "INTEGER",
        "title": "TEXT"
      },
      "articles": {
        "sku": "TEXT",
        "label": "INTEGER"
      },
      "depots": {
        "id": "TEXT",
        "title": "TEXT"
      },
      "tickets": {
        "id": "TEXT",
        "depot": "TEXT",
        "opened": "TEXT",
        "final": "INTEGER"
      },
      "details": {
        "ticket": "TEXT",
        "pos": "INTEGER",
        "sku": "TEXT",
        "units": "INTEGER",
        "cents": "INTEGER"
      },
      "dispatch": {
        "id": "INTEGER",
        "ticket": "TEXT",
        "sku": "TEXT",
        "depot": "TEXT",
        "units": "INTEGER"
      }
    },
    "data": {
      "descriptions": [
        {
          "id": 10,
          "title": "Milk"
        },
        {
          "id": 20,
          "title": "Bread"
        }
      ],
      "articles": [
        {
          "sku": "M",
          "label": 10
        },
        {
          "sku": "B",
          "label": 20
        }
      ],
      "depots": [
        {
          "id": "W",
          "title": "Central"
        }
      ],
      "tickets": [
        {
          "id": "R1",
          "depot": "W",
          "opened": "2025-01-01T08:00:00Z",
          "final": 1
        },
        {
          "id": "R2",
          "depot": "W",
          "opened": "2025-01-02T08:00:00Z",
          "final": 1
        }
      ],
      "details": [
        {
          "ticket": "R1",
          "pos": 2,
          "sku": "B",
          "units": 1,
          "cents": 150
        },
        {
          "ticket": "R1",
          "pos": 1,
          "sku": "M",
          "units": 2,
          "cents": 250
        },
        {
          "ticket": "R2",
          "pos": 1,
          "sku": "B",
          "units": 1,
          "cents": 150
        }
      ],
      "dispatch": [
        {
          "id": 1,
          "ticket": "R1",
          "sku": "M",
          "depot": "W",
          "units": 2
        },
        {
          "id": 2,
          "ticket": "R1",
          "sku": "B",
          "depot": "W",
          "units": 1
        },
        {
          "id": 3,
          "ticket": "R2",
          "sku": "B",
          "depot": "W",
          "units": 1
        }
      ]
    }
  },
  "ledger": {
    "profile": {
      "source": {
        "type": "sql",
        "tenant_id": "market",
        "source_id": "erp",
        "timezone": "Asia/Yerevan",
        "interval": 60
      },
      "sales_recorder": "POS",
      "minimum_rows": {
        "products": 2,
        "warehouses": 1,
        "receipts": 2,
        "receipt_items": 3,
        "movements": 3
      },
      "entities": {
        "products": {
          "entity": "goods",
          "mapping": {
            "id": {
              "path": "code",
              "values": {
                "101": "M",
                "202": "B"
              }
            },
            "name": "caption"
          }
        },
        "warehouses": {
          "entity": "sites",
          "mapping": {
            "id": {
              "path": "site",
              "values": {
                "77": "W"
              }
            },
            "name": "label"
          }
        },
        "receipts": {
          "entity": "journal",
          "order": "bill,seq",
          "group_by": [
            "bill"
          ],
          "consistent": [
            "site",
            "day",
            "state"
          ],
          "mapping": {
            "id": "bill",
            "warehouse": {
              "path": "site",
              "values": {
                "77": "W"
              }
            },
            "posted": {
              "path": "state",
              "values": {
                "closed": "true",
                "open": "false"
              }
            },
            "event_time": {
              "path": "day",
              "format": "%d.%m.%Y %H:%M"
            }
          },
          "items": {
            "section": "rows",
            "mapping": {
              "product": {
                "path": "code",
                "values": {
                  "101": "M",
                  "202": "B"
                }
              },
              "quantity": "qty",
              "unit_price": {
                "path": "price",
                "decimal_comma": true
              },
              "amount": {
                "path": "gross",
                "decimal_comma": true
              }
            }
          }
        },
        "movements": {
          "entity": "issue_archive",
          "union": [
            "issue_current"
          ],
          "mapping": {
            "id": {
              "parts": [
                "ref",
                "item"
              ]
            },
            "warehouse": {
              "path": "site",
              "values": {
                "77": "W"
              }
            },
            "product": {
              "path": "item",
              "values": {
                "101": "M",
                "202": "B"
              }
            },
            "quantity": "delta",
            "recorder": "ref",
            "recorder_type": {
              "constant": "POS"
            },
            "direction": {
              "constant": "Expense"
            },
            "posted": {
              "constant": true
            }
          }
        }
      }
    },
    "schema": {
      "goods": {
        "code": "TEXT",
        "caption": "TEXT"
      },
      "sites": {
        "site": "TEXT",
        "label": "TEXT"
      },
      "journal": {
        "bill": "TEXT",
        "seq": "INTEGER",
        "site": "TEXT",
        "day": "TEXT",
        "state": "TEXT",
        "code": "TEXT",
        "qty": "INTEGER",
        "price": "TEXT",
        "gross": "TEXT"
      },
      "issue_archive": {
        "ref": "TEXT",
        "item": "TEXT",
        "site": "TEXT",
        "delta": "INTEGER"
      },
      "issue_current": {
        "ref": "TEXT",
        "item": "TEXT",
        "site": "TEXT",
        "delta": "INTEGER"
      }
    },
    "data": {
      "goods": [
        {
          "code": "101",
          "caption": "Milk"
        },
        {
          "code": "202",
          "caption": "Bread"
        }
      ],
      "sites": [
        {
          "site": "77",
          "label": "Central"
        }
      ],
      "journal": [
        {
          "bill": "R1",
          "seq": 2,
          "site": "77",
          "day": "01.01.2025 12:00",
          "state": "closed",
          "code": "202",
          "qty": 1,
          "price": "1,50",
          "gross": "1,50"
        },
        {
          "bill": "R2",
          "seq": 1,
          "site": "77",
          "day": "02.01.2025 12:00",
          "state": "closed",
          "code": "202",
          "qty": 1,
          "price": "1,50",
          "gross": "1,50"
        },
        {
          "bill": "R1",
          "seq": 1,
          "site": "77",
          "day": "01.01.2025 12:00",
          "state": "closed",
          "code": "101",
          "qty": 2,
          "price": "2,50",
          "gross": "5,00"
        }
      ],
      "issue_archive": [
        {
          "ref": "R1",
          "item": "101",
          "site": "77",
          "delta": -2
        },
        {
          "ref": "R1",
          "item": "202",
          "site": "77",
          "delta": -1
        }
      ],
      "issue_current": [
        {
          "ref": "R2",
          "item": "202",
          "site": "77",
          "delta": -1
        }
      ]
    }
  },
  "documents": {
    "profile": {
      "source": {
        "type": "sql",
        "tenant_id": "express",
        "source_id": "erp",
        "interval": 120
      },
      "sales_recorder": "checkout",
      "minimum_rows": {
        "products": 2,
        "warehouses": 1,
        "receipts": 2,
        "receipt_items": 3,
        "movements": 3
      },
      "entities": {
        "products": {
          "entity": "events",
          "filters": {
            "kind": "product"
          },
          "json_fields": [
            "body"
          ],
          "mapping": {
            "id": {
              "path": "body.key",
              "text": "upper"
            },
            "name": {
              "path": "body.labels.en",
              "fallback": [
                "body.labels.fallback"
              ]
            }
          }
        },
        "warehouses": {
          "entity": "events",
          "filters": {
            "kind": "location"
          },
          "json_fields": [
            "body"
          ],
          "mapping": {
            "id": "body.key",
            "name": "body.name"
          }
        },
        "receipts": {
          "entity": "events",
          "filters": {
            "kind": "sale"
          },
          "json_fields": [
            "body"
          ],
          "mapping": {
            "id": "body.key",
            "warehouse": "body.shop.id",
            "posted": "body.ok",
            "event_time": "body.ts"
          },
          "items": {
            "section": "body.cart",
            "mapping": {
              "product": "sku",
              "quantity": "qty",
              "unit_price": "rate",
              "amount": "due"
            }
          }
        },
        "movements": {
          "entity": "events",
          "filters": {
            "kind": "issue"
          },
          "json_fields": [
            "body"
          ],
          "mapping": {
            "id": "body.id",
            "product": "body.sku",
            "warehouse": "body.site",
            "quantity": "body.qty",
            "recorder": "body.doc",
            "recorder_type": {
              "constant": "checkout"
            },
            "direction": {
              "constant": "Expense"
            },
            "posted": {
              "constant": true
            }
          }
        }
      }
    },
    "schema": {
      "events": {
        "kind": "TEXT",
        "body": "TEXT"
      }
    },
    "data": {
      "events": [
        {
          "kind": "product",
          "body": "{\"key\":\"m\",\"labels\":{\"en\":\"Milk\"}}"
        },
        {
          "kind": "product",
          "body": "{\"key\":\"b\",\"labels\":{\"fallback\":\"Bread\"}}"
        },
        {
          "kind": "location",
          "body": "{\"key\":\"W\",\"name\":\"Central\"}"
        },
        {
          "kind": "sale",
          "body": "{\"key\":\"R1\",\"shop\":{\"id\":\"W\"},\"ts\":\"2025-01-01T08:00:00Z\",\"ok\":true,\"cart\":[{\"sku\":\"M\",\"qty\":2,\"rate\":2.5,\"due\":5},{\"sku\":\"B\",\"qty\":1,\"rate\":1.5,\"due\":1.5}]}"
        },
        {
          "kind": "sale",
          "body": "{\"key\":\"R2\",\"shop\":{\"id\":\"W\"},\"ts\":\"2025-01-02T08:00:00Z\",\"ok\":true,\"cart\":[{\"sku\":\"B\",\"qty\":1,\"rate\":1.5,\"due\":1.5}]}"
        },
        {
          "kind": "issue",
          "body": "{\"id\":1,\"doc\":\"R1\",\"sku\":\"M\",\"site\":\"W\",\"qty\":-2}"
        },
        {
          "kind": "issue",
          "body": "{\"id\":2,\"doc\":\"R1\",\"sku\":\"B\",\"site\":\"W\",\"qty\":-1}"
        },
        {
          "kind": "issue",
          "body": "{\"id\":3,\"doc\":\"R2\",\"sku\":\"B\",\"site\":\"W\",\"qty\":-1}"
        }
      ]
    }
  }
};
const contract={"fields": {"products": ["business_date", "business_id", "category", "code", "currency", "deleted", "event_time", "id", "modified", "name", "posted", "unit", "version"], "warehouses": ["business_date", "business_id", "currency", "deleted", "event_time", "id", "modified", "name", "posted", "store", "version"], "receipts": ["business_date", "business_id", "currency", "deleted", "event_time", "id", "modified", "posted", "total", "version", "warehouse"], "receipt_items": ["amount", "business_date", "business_id", "currency", "deleted", "event_time", "id", "modified", "posted", "product", "quantity", "receipt", "unit_price", "version"], "movements": ["business_date", "business_id", "currency", "deleted", "direction", "event_time", "id", "modified", "posted", "product", "quantity", "recorder", "recorder_type", "version", "warehouse"]}, "required": {"products": ["id", "name"], "warehouses": ["id", "name"], "receipts": ["event_time", "id", "warehouse"], "receipt_items": ["amount", "id", "product", "quantity", "receipt", "unit_price"], "movements": ["id", "product", "quantity", "warehouse"]}};
function pathValue(row,path){
 return path?.split('.').reduce((a,k)=>a && Object.hasOwn(a,k)?a[k]:undefined,row)
}
function mapped(type,row,rules){
 const out={}
 for(const [key,spec] of Object.entries(rules)){
  const r=typeof spec==='string'?{path:spec}:spec
  let value=r.path?pathValue(row,r.path):r.constant
  for(const path of r.fallback||[])if(value==null||value==='')value=pathValue(row,path)
  if(r.parts?.length)value=JSON.stringify(r.parts.map(p=>pathValue(row,p)))
  if(value==null||value==='')value=r.default
  if(r.values)value=r.values[String(value)]
  if(value==null||value===''){
   if(r.required)throw Error(type+' needs '+key)
   continue
  }
  if(['quantity','amount','total','unit_price'].includes(key)){
   const number=x=>Number(r.decimal_comma?String(x).replace(',','.'):x)
   value=number(value)*Number(r.factor??1)
   if(r.multiply_by)value*=number(pathValue(row,r.multiply_by))
   if(r.subtract)value-=number(pathValue(row,r.subtract))
   if(r.direction)value*=r.signs[pathValue(row,r.direction)]
   if(!Number.isFinite(value))throw Error('Invalid '+key)
  }else if(['deleted','posted'].includes(key)){
   if(!/^(true|false|1|0)$/i.test(value))throw Error('Invalid '+key)
   value=/^(true|1)$/i.test(value)
  }else if(key==='event_time'){
   if(r.format==='%d.%m.%Y %H:%M')value=value.replace(/^(\d+)\.(\d+)\.(\d+) (.*)$/,'$3-$2-$1T$4:00+04:00')
   value=new Date(value).toISOString()
  }else{
   value=String(value).trim()
   if(r.text==='upper')value=value.toUpperCase()
   if(r.text==='lower')value=value.toLowerCase()
  }
  out[key]=value
 }
 for(const field of contract.required[type])if(!['receipt','id'].includes(field)||type!=='receipt_items'){
  if(out[field]==null)throw Error(type+' needs '+field)
 }
 return out
}
function transform({profile,data}){
 const result={products:[],warehouses:[],receipts:[],receipt_items:[],movements:[]}
 for(const [type,e] of Object.entries(profile.entities)){
  let rows=[e.entity,...(e.union||[])].flatMap(t=>structuredClone(data[t])).filter(row=>Object.entries(e.filters||{}).every(([k,v])=>row[k]===v))
  for(const row of rows){
   for(const field of e.json_fields||[])row[field]=JSON.parse(row[field])
   for(const lookup of e.lookups||[]){
    const match=data[lookup.table].find(x=>x[lookup.remote]===row[lookup.local])
    for(const [alias,field] of Object.entries(lookup.fields))row[alias]=match?.[field]
   }
   if(e.items?.table)row[e.items.section]=data[e.items.table].filter(x=>x[e.items.parent]===row[e.mapping.id]).sort((a,b)=>a[e.items.order]-b[e.items.order])
  }
  if(e.order)rows.sort((a,b)=>{for(const k of e.order.split(',')){let n=String(a[k]).localeCompare(String(b[k]),'en',{numeric:true});if(n)return n}return 0})
  if(e.group_by?.length){
   const groups=new Map()
   for(const row of rows){
    const key=JSON.stringify(e.group_by.map(k=>row[k]))
    if(!groups.has(key))groups.set(key,{...row,[e.items.section]:[]})
    const head=groups.get(key)
    if(e.consistent?.some(k=>head[k]!==row[k]))throw Error('Inconsistent header')
    head[e.items.section].push(row)
   }
   rows=[...groups.values()]
  }
  for(const row of rows){
   const item=mapped(type,row,e.mapping)
   if(result[type].some(x=>x.id===item.id))throw Error('Duplicate '+type+' ID')
   if(e.items){
    const lines=pathValue(row,e.items.section)
    if(!lines?.length)throw Error('Missing receipt lines')
    let total=0
    for(const line of lines){
     const value=mapped('receipt_items',line,e.items.mapping)
     if(Math.abs(value.amount-value.quantity*value.unit_price)>1e-8)throw Error('Line amount mismatch')
     total+=value.amount
     result.receipt_items.push({receipt:item.id,...value})
    }
    if(item.total!=null&&Math.abs(item.total-total)>1e-8)throw Error('Receipt total mismatch')
    item.total=total
   }
   result[type].push(item)
  }
 }
 for(const [n,items] of Object.entries(result)){
  if(items.length<(profile.minimum_rows[n]||1))throw Error('Insufficient '+n)
  for(const row of items){
   if(row.warehouse&&!result.warehouses.some(w=>w.id===row.warehouse))throw Error('Unknown warehouse')
   if(row.product&&!result.products.some(p=>p.id===row.product))throw Error('Unknown product')
  }
 }
 return result
}
function demoReview(s){
 const preview=transform(s),receipts=preview.receipts.filter(x=>x.posted&&!x.deleted)
 const sales={receipts:receipts.length,lines:0,movements:0,sold:0,issued:0,amount:0,differences:[]}
 const groups=new Map()
 function group(id,w,p){
  const key=JSON.stringify([id,w,p])
  if(!groups.has(key))groups.set(key,{receipt:id,warehouse:w,product:p,sold:0,issued:0})
  return groups.get(key)
 }
 for(const h of receipts){
  sales.amount+=h.total
  for(const l of preview.receipt_items.filter(l=>l.receipt===h.id)){
   sales.lines++;sales.sold+=l.quantity;group(h.id,h.warehouse,l.product).sold+=l.quantity
  }
 }
 for(const m of preview.movements.filter(x=>x.posted&&!x.deleted&&x.direction==='Expense'&&x.recorder_type===s.profile.sales_recorder)){
  sales.movements++;sales.issued-=m.quantity;group(m.recorder,m.warehouse,m.product).issued-=m.quantity
 }
 sales.differences=[...groups.values()].filter(x=>x.sold!==x.issued)
 const counts=Object.fromEntries(Object.entries(preview).map(([n,rows])=>[n,rows.length]))
 const total=Object.values(counts).reduce((a,b)=>a+b,0)
 const issues=sales.differences.length?['Sales and inventory disagree']:[]
 if(JSON.stringify(transform(s))!==JSON.stringify(preview))issues.push('Replay changed')
 const stage={inserted:0,updated:0,duplicates:total,failed:0,errors:{}}
 return {counts,preview,checks:{sales},baseline:{...stage,inserted:total,duplicates:0},replay:stage,reconciliation:{...stage,failed:issues.length},issues,ready:!issues.length}
}
function demoApi(name,op,body){
 if(!op)return {...contract,sources:Object.entries(examples).map(([name,s])=>({name,active:!!s.timer,interval:s.profile.source.interval,last:s.last}))}
 const s=examples[name]
 if(op==='discover')return structuredClone({profile:s.profile,schema:s.schema})
 if(op==='save'){s.profile=structuredClone(body.profile);s.review=null;return}
 if(op==='review')return s.review=demoReview(s)
 if(op==='stop'){clearInterval(s.timer);s.timer=null;return}
 if(op==='start'){
  if(!s.review?.ready||!Number.isInteger(body.seconds)||body.seconds<1||body.seconds>86400)throw Error('Review the mapping and choose 1 to 86400 seconds.')
  s.profile.source.interval=body.seconds
  function tick(){
   const review=demoReview(s)
   s.last={...(s.last?review.replay:review.baseline),finished:new Date().toISOString()}
  }
  tick();s.timer=setInterval(tick,body.seconds*1000)
 }
}

export { demoApi };
