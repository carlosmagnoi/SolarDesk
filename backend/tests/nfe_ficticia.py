"""Monta XML de NF-e inventados. Nenhum nome, documento ou valor daqui vem de uma nota real."""

from dataclasses import dataclass, field

from app.validacoes.documentos import _digito

NS = "http://www.portalfiscal.inf.br/nfe"
FORNECEDOR = "TESTE000000161"
"""CNPJ alfanumérico, com dígitos calculados para o teste."""
EMPRESA = "12ABC34501DE35"
"""Exemplo da documentação da Receita Federal."""

ICMS = (
    "<ICMS><ICMS10><orig>0</orig><CST>10</CST><modBC>3</modBC><vBC>1000.00</vBC><pICMS>18.0000</pICMS>"
    "<vICMS>180.00</vICMS><vBCFCP>1000.00</vBCFCP><pFCP>2.0000</pFCP><vFCP>20.00</vFCP><modBCST>4</modBCST>"
    "<vBCST>1400.00</vBCST><pICMSST>18.0000</pICMSST><vICMSST>72.00</vICMSST></ICMS10></ICMS>"
)
IPI = (
    "<IPI><cEnq>999</cEnq><IPITrib><CST>50</CST><vBC>1000.00</vBC><pIPI>0.0000</pIPI><vIPI>0.00</vIPI></IPITrib></IPI>"
)
PIS = "<PIS><PISAliq><CST>01</CST><vBC>1000.00</vBC><pPIS>1.6500</pPIS><vPIS>16.50</vPIS></PISAliq></PIS>"
COFINS = (
    "<COFINS><COFINSAliq><CST>01</CST><vBC>1000.00</vBC><pCOFINS>7.6000</pCOFINS><vCOFINS>76.00</vCOFINS>"
    "</COFINSAliq></COFINS>"
)
IBSCBS = (
    "<IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib><gIBSCBS><vBC>1000.00</vBC>"
    "<gIBSUF><pIBSUF>0.1000</pIBSUF><vIBSUF>1.00</vIBSUF></gIBSUF>"
    "<gIBSMun><pIBSMun>0.0000</pIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun><vIBS>1.00</vIBS>"
    "<gCBS><pCBS>0.9000</pCBS><vCBS>9.00</vCBS></gCBS></gIBSCBS></IBSCBS>"
)
ISENTO = (
    "<ICMS><ICMS40><orig>0</orig><CST>40</CST></ICMS40></ICMS>"
    "<PIS><PISNT><CST>07</CST></PISNT></PIS><COFINS><COFINSNT><CST>07</CST></COFINSNT></COFINS>"
)
TOTAL_IBSCBS = (
    "<IBSCBSTot><vBCIBSCBS>1000.00</vBCIBSCBS><gIBS><gIBSUF><vDif>0.00</vDif><vDevTrib>0.00</vDevTrib>"
    "<vIBSUF>1.00</vIBSUF></gIBSUF><gIBSMun><vDif>0.00</vDif><vDevTrib>0.00</vDevTrib><vIBSMun>0.00</vIBSMun></gIBSMun>"
    "<vIBS>1.00</vIBS><vCredPres>0.00</vCredPres><vCredPresCondSus>0.00</vCredPresCondSus></gIBS>"
    "<gCBS><vDif>0.00</vDif><vDevTrib>0.00</vDevTrib><vCBS>9.00</vCBS><vCredPres>0.00</vCredPres>"
    "<vCredPresCondSus>0.00</vCredPresCondSus></gCBS></IBSCBSTot>"
)


@dataclass
class NotaFicticia:
    numero: int = 1234
    emitente: str = FORNECEDOR
    nome: str = "Distribuidora Fictícia de Teste Ltda."
    destinatario: str = EMPRESA
    ambiente: int = 1
    protocolo: str | None = "100"
    """`cStat`; `None` gera só a `NFe`, sem `nfeProc`."""
    chave: str | None = None
    trocar: dict[str, str] = field(default_factory=dict)
    """Substituições no texto final, para montar os casos defeituosos."""

    def chave_calculada(self) -> str:
        base = f"352612{self.emitente.zfill(14)}55001{self.numero:09d}112345678"
        return base + _digito(base)

    def xml(self) -> bytes:
        chave = self.chave or self.chave_calculada()
        documento = "CPF" if len(self.emitente) == 11 else "CNPJ"
        nota = f"""<NFe xmlns="{NS}"><infNFe versao="4.00" Id="NFe{chave}"><ide><cUF>35</cUF><cNF>12345678</cNF>\
<natOp>Venda de mercadoria</natOp><mod>55</mod><serie>1</serie><nNF>{self.numero}</nNF>\
<dhEmi>2026-12-10T09:30:00-03:00</dhEmi><tpNF>1</tpNF><idDest>1</idDest><cMunFG>3550308</cMunFG><tpImp>1</tpImp>\
<tpEmis>1</tpEmis><cDV>{chave[-1]}</cDV><tpAmb>{self.ambiente}</tpAmb><finNFe>1</finNFe><indFinal>0</indFinal>\
<indPres>9</indPres><procEmi>0</procEmi><verProc>teste</verProc></ide>\
<emit><{documento}>{self.emitente}</{documento}><xNome>{self.nome}</xNome><xFant>Fictícia Solar</xFant><enderEmit>\
<xLgr>Rua do Exemplo</xLgr><nro>100</nro><xBairro>Centro</xBairro><cMun>3550308</cMun><xMun>São Paulo</xMun><UF>SP</UF>\
<CEP>01000000</CEP><cPais>1058</cPais><xPais>Brasil</xPais></enderEmit><IE>111111111111</IE><CRT>3</CRT></emit>\
<dest><CNPJ>{self.destinatario}</CNPJ><xNome>Integradora Fictícia Ltda.</xNome><enderDest><xLgr>Avenida Modelo</xLgr>\
<nro>200</nro><xBairro>Centro</xBairro><cMun>3550308</cMun><xMun>São Paulo</xMun><UF>SP</UF></enderDest>\
<indIEDest>9</indIEDest></dest>\
<det nItem="1"><prod>\
<cProd>MOD-550</cProd><cEAN>SEM GTIN</cEAN><xProd>Módulo fotovoltaico fictício 550 W &amp; cabo</xProd>\
<NCM>85414300</NCM><CEST>1006500</CEST><CFOP>5405</CFOP><uCom>UN</uCom><qCom>3.0000</qCom><vUnCom>333.3333333333</vUnCom>\
<vProd>1000.00</vProd><cEANTrib>SEM GTIN</cEANTrib>\
<uTrib>UN</uTrib><qTrib>3.0000</qTrib><vUnTrib>333.3333333333</vUnTrib>\
<vFrete>30.00</vFrete><vDesc>50.00</vDesc><indTot>1</indTot></prod>\
<imposto>{ICMS}{IPI}{PIS}{COFINS}{IBSCBS}</imposto></det>\
<det nItem="2"><prod><cProd>CABO</cProd><cEAN>SEM GTIN</cEAN><xProd>Cabo solar fictício 6 mm</xProd><NCM>85444900</NCM>\
<CFOP>5102</CFOP>\
<uCom>M</uCom><qCom>12.3456</qCom><vUnCom>4.05</vUnCom><vProd>50.00</vProd><cEANTrib>SEM GTIN</cEANTrib>\
<uTrib>M</uTrib><qTrib>12.3456</qTrib><vUnTrib>4.05</vUnTrib><indTot>1</indTot></prod><imposto>{ISENTO}</imposto></det>\
<total><ICMSTot><vBC>1000.00</vBC><vICMS>180.00</vICMS><vICMSDeson>0.00</vICMSDeson><vFCP>20.00</vFCP>\
<vBCST>1400.00</vBCST><vST>72.00</vST><vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet><vProd>1050.00</vProd>\
<vFrete>30.00</vFrete><vSeg>0.00</vSeg><vDesc>50.00</vDesc><vII>0.00</vII><vIPI>0.00</vIPI><vIPIDevol>0.00</vIPIDevol>\
<vPIS>16.50</vPIS><vCOFINS>76.00</vCOFINS><vOutro>0.00</vOutro><vNF>1102.00</vNF></ICMSTot>{TOTAL_IBSCBS}\
<vNFTot>1112.00</vNFTot></total>\
<transp><modFrete>0</modFrete></transp><pag><detPag><tPag>15</tPag><vPag>1102.00</vPag></detPag></pag></infNFe></NFe>"""
        if self.protocolo:
            nota = (
                f'<nfeProc xmlns="{NS}" versao="4.00">{nota}<protNFe versao="4.00"><infProt>'
                f"<tpAmb>{self.ambiente}</tpAmb><verAplic>teste</verAplic><chNFe>{chave}</chNFe>"
                "<dhRecbto>2026-12-10T09:31:00-03:00</dhRecbto><nProt>135260000000001</nProt>"
                f"<digVal>AAAAAAAAAAAAAAAAAAAAAAAAAAA=</digVal><cStat>{self.protocolo}</cStat>"
                "<xMotivo>Autorizado</xMotivo></infProt></protNFe></nfeProc>"
            )
        for antes, depois in self.trocar.items():
            assert antes in nota, antes
            nota = nota.replace(antes, depois, 1)
        return f'<?xml version="1.0" encoding="UTF-8"?>{nota}'.encode()
