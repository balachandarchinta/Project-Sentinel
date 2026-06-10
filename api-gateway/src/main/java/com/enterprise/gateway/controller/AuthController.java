package com.enterprise.gateway.controller;

import com.enterprise.gateway.config.JwtService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final JwtService jwtService;

    @Autowired
    public AuthController(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> credentials) {
        String username = credentials.get("username");
        String password = credentials.get("password");

        String role = null;
        if ("admin".equals(username) && "admin123".equals(password)) {
            role = "ROLE_ADMIN";
        } else if ("support".equals(username) && "support123".equals(password)) {
            role = "ROLE_SUPPORT";
        } else if ("operations".equals(username) && "ops123".equals(password)) {
            role = "ROLE_OPERATIONS";
        } else if ("owner".equals(username) && "owner123".equals(password)) {
            role = "ROLE_OWNER";
        }

        if (role == null) {
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("message", "Invalid username or password");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(errorResponse);
        }

        String token = jwtService.generateToken(username, role);

        Map<String, Object> response = new HashMap<>();
        response.put("token", token);
        response.put("expiresIn", 3600);
        response.put("roles", Collections.singletonList(role));
        response.put("username", username);

        return ResponseEntity.ok(response);
    }
}
