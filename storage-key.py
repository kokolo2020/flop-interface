#!/usr/bin/env python3
"""Derive the public Testnet balance lookup suffix from a Substrate SS58 address."""
from hashlib import blake2b
import sys

ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

def storage_suffix(address):
    if len(address) != 48 or not address.startswith("5"):
        raise ValueError("Expected a 48-character prefix-42 public SS58 address.")
    value = 0
    for c in address:
        value = value * 58 + ALPHABET.index(c)
    raw = value.to_bytes((value.bit_length() + 7) // 8, "big")
    if len(raw) != 35 or raw[0] != 42 or raw[-2:] != blake2b(b"SS58PRE" + raw[:-2]).digest()[:2]:
        raise ValueError("Invalid public SS58 address or checksum.")
    pub = raw[1:33]
    return (blake2b(pub, digest_size=16).digest() + pub).hex()

if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            raise ValueError("Usage: storage-key.py PUBLIC_SS58_ADDRESS")
        print(storage_suffix(sys.argv[1]))
    except ValueError as error:
        sys.exit(str(error))
