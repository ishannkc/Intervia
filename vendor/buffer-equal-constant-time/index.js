/*jshint node:true */
'use strict';

// Local drop-in replacement for buffer-equal-constant-time@1.0.1.
//
// The published package reads `require('buffer').SlowBuffer.prototype` at
// module load time. Node.js 26 removed the long-deprecated SlowBuffer export,
// so requiring it crashes with "Cannot read properties of undefined (reading
// 'prototype')". That crash bubbles up through jwa -> jws -> jsonwebtoken /
// firebase-admin (and google-auth-library), breaking the whole server bundle.
//
// This implementation keeps the same API (bufferEq, install, restore) without
// touching SlowBuffer.

var Buffer = require('buffer').Buffer;

module.exports = bufferEq;

function bufferEq(a, b) {
  // shortcutting on type is necessary for correctness
  if (!Buffer.isBuffer(a) || !Buffer.isBuffer(b)) {
    return false;
  }

  // buffer sizes should be well-known information, so despite this
  // shortcutting, it doesn't leak any information about the *contents* of the
  // buffers.
  if (a.length !== b.length) {
    return false;
  }

  var c = 0;
  for (var i = 0; i < a.length; i++) {
    /*jshint bitwise:false */
    c |= a[i] ^ b[i]; // XOR
  }
  return c === 0;
}

bufferEq.install = function () {
  Buffer.prototype.equal = function equal(that) {
    return bufferEq(this, that);
  };
};

var origBufEqual = Buffer.prototype.equal;
bufferEq.restore = function () {
  Buffer.prototype.equal = origBufEqual;
};
