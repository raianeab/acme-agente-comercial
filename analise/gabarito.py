"""Gabarito independente do case ACME.

Uso:  python gabarito.py <pasta_com_os_csvs>
Calcula a auditoria de qualidade e as 5 respostas (com variantes) usando só pandas,
para comparar depois com o que o agente Eve responde.

Definição de faturamento usada: quantidade * preco_unitario * (1 - desconto_pct)
(preco_unitario é sempre igual ao preço de tabela; desconto_pct é fração 0–0.30).
"""
import sys
import numpy as np
import pandas as pd

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 20)

D = sys.argv[1] if len(sys.argv) > 1 else "."
lojas = pd.read_csv(f"{D}/lojas.csv", parse_dates=["data_abertura"])
prods = pd.read_csv(f"{D}/produtos.csv")
vendas = pd.read_csv(f"{D}/vendas.csv", parse_dates=["data"])

def titulo(t):
    print("\n" + "=" * 70 + f"\n{t}\n" + "=" * 70)

# ---------------------------------------------------------------- auditoria
titulo("AUDITORIA DE QUALIDADE")
print("linhas:", len(vendas), "| período:", vendas.data.min().date(), "a", vendas.data.max().date())
print("nulos:", int(vendas.isna().sum().sum()))
print("id_venda duplicado:", vendas.id_venda.duplicated().sum())
print("linha duplicada (sem id):", vendas.drop(columns="id_venda").duplicated().sum())
print("chave data+loja+produto duplicada:", vendas.duplicated(["data", "id_loja", "id_produto"]).sum())
print("quantidade <= 0:", (vendas.quantidade <= 0).sum(), "| máx:", vendas.quantidade.max())
print("descontos distintos:", sorted(vendas.desconto_pct.unique()))
print("lojas/produtos órfãos:",
      (~vendas.id_loja.isin(lojas.id_loja)).sum(), (~vendas.id_produto.isin(prods.id_produto)).sum())

m = vendas.merge(prods, on="id_produto").merge(lojas, on="id_loja", suffixes=("_produto", "_loja"))
m["mes"] = m.data.dt.to_period("M").astype(str)
m["bruto"] = m.quantidade * m.preco_unitario
m["fat"] = m.bruto * (1 - m.desconto_pct)

print("preco_unitario diferente do preço de tabela:", (abs(m.preco_unitario - m.preco_tabela) > 0.001).sum())
print("vendas antes da abertura da loja:", (m.data < m.data_abertura).sum())
print("\ndias com venda por mês e loja:")
print(m.groupby(["mes", "id_loja"]).data.nunique().unstack())
print("\ndesconto médio por dia em novembro (Black Friday 23–29/11):")
print(m[m.mes == "2026-11"].groupby(m.data.dt.day).desconto_pct.mean().round(3).to_dict())
print("\ntotais por mês:")
print(m.groupby("mes")[["quantidade", "bruto", "fat"]].sum().round(2))

# ---------------------------------------------------------------- Q1
titulo("Q1. Loja com maior faturamento em outubro/2026")
o = m[m.mes == "2026-10"]
q1 = o.groupby(["id_loja", "nome_loja"]).agg(fat=("fat", "sum"), bruto=("bruto", "sum"),
                                              unidades=("quantidade", "sum")).sort_values("fat", ascending=False)
print(q1.round(2))
print("\nfaturamento por loja e mês (mostra que a liderança é estável):")
print(m.pivot_table(index="nome_loja", columns="mes", values="fat", aggfunc="sum").round(0))

# ---------------------------------------------------------------- Q2
titulo("Q2. Categoria que mais cresceu de setembro para outubro")
def cresc(df, valor="fat"):
    t = df[df.mes.isin(["2026-09", "2026-10"])].pivot_table(
        index="categoria", columns="mes", values=valor, aggfunc="sum")
    t["var_abs"] = t["2026-10"] - t["2026-09"]
    t["var_pct"] = (t["2026-10"] / t["2026-09"] - 1) * 100
    t["var_pct_por_dia"] = ((t["2026-10"] / 31) / (t["2026-09"] / 30) - 1) * 100
    return t.sort_values("var_abs", ascending=False).round(2)
print("todas as lojas (faturamento):"); print(cresc(m))
print("\nsem L06 Moinhos (aberta 01/09) — mesmas lojas nos dois meses:"); print(cresc(m[m.id_loja != "L06"]))
print("\nem unidades, todas as lojas:"); print(cresc(m, "quantidade"))
print("\ncontribuição por produto (faturamento, todas as lojas):")
print(cresc(m.assign(categoria=m.categoria + " / " + m.nome_produto)).head(8))

# ---------------------------------------------------------------- Q3
titulo("Q3. Unidades da Cadeira Escritório Flex em Curitiba em novembro")
print("lojas em Curitiba:", lojas[lojas.cidade == "Curitiba"][["id_loja", "nome"]].values.tolist())
c = m[(m.nome_produto == "Cadeira Escritório Flex") & (m.cidade == "Curitiba") & (m.mes == "2026-11")]
bf = c.data.between("2026-11-23", "2026-11-29")
print("total:", c.quantidade.sum(), "| fora da Black Friday:", c[~bf].quantidade.sum(),
      "| na semana 23–29/11:", c[bf].quantidade.sum(), "| linhas:", len(c))
print("histórico mensal:", m[(m.id_produto == "P02") & (m.id_loja == "L05")].groupby("mes").quantidade.sum().to_dict())

# ---------------------------------------------------------------- Q4
titulo("Q4. Produto indo mal (vários critérios)")
mad = m[m.id_loja != "L06"]  # lojas maduras, para não confundir com a entrada da L06
u = mad.pivot_table(index="nome_produto", columns="mes", values="quantidade", aggfunc="sum")
u["jul_out_%"] = (u["2026-10"] / u["2026-07"] - 1) * 100
u["nov_vs_jul_%"] = (u["2026-11"] / u["2026-07"] - 1) * 100
print("unidades, lojas L01–L05 (ordenado pela queda jul→out, antes da Black Friday):")
print(u.sort_values("jul_out_%").round(1))
print("\nLuminária de Mesa Arco por loja (unidades):")
print(m[m.id_produto == "P10"].pivot_table(index="nome_loja", columns="mes", values="quantidade", aggfunc="sum"))
tot = m.groupby("nome_produto").agg(fat=("fat", "sum"), un=("quantidade", "sum"))
print("\nmenor faturamento no período:", tot.fat.idxmin(), round(tot.fat.min(), 2))
print("menor volume em unidades:", tot.un.idxmin(), tot.un.min())

# ---------------------------------------------------------------- Q5
titulo("Q5. Produto com mais margem")
print("colunas disponíveis:", list(prods.columns), list(vendas.columns))
print("Não há custo -> margem NÃO é calculável. Aproximações (rotular como tal):")
r = m.groupby("nome_produto").agg(fat=("fat", "sum"), bruto=("bruto", "sum"),
                                  un=("quantidade", "sum"), preco_tabela=("preco_tabela", "first"))
r["desconto_efetivo_%"] = (1 - r.fat / r.bruto) * 100
r["%_do_faturamento"] = r.fat / r.fat.sum() * 100
print(r.sort_values("fat", ascending=False).round(2))
