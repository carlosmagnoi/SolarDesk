"""Rotas da versão 1. Uma mudança que quebre quem já usa a API vai para /api/v2."""

from fastapi import APIRouter

from app.rotas import acesso, notas, saude

PREFIXO = "/api/v1"

roteador = APIRouter(prefix=PREFIXO)
roteador.include_router(saude.roteador)
roteador.include_router(acesso.roteador)
roteador.include_router(notas.roteador)
