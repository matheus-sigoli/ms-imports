# ADR 0006: Dados pessoais mínimos (LGPD)

- **Status:** proposta: **precisa da sua decisão**

## Contexto
Hoje o checkout pede só nome, e-mail, celular e endereço. **Não pede CPF.**

## Em aberto
Para emitir nota fiscal e para algumas transportadoras, o CPF costuma ser obrigatório. Se você for emitir NF-e, adicionar o campo CPF (com validação de dígitos) no checkout e na coluna `customer` do pedido.

## Consequência de não decidir
A loja funciona, mas a emissão de nota fiscal teria que pedir o CPF ao cliente depois.
